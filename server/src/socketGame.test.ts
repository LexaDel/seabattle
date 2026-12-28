import type { PlayerGameView, RoomView, SocketAck } from '@seabattle/game-protocol';
import type { Socket } from 'socket.io-client';

import jwt from 'jsonwebtoken';
import { io as ClientIo } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    PORT: 3001,
    DATABASE_URL: 'postgresql://seabattle:seabattle@localhost:5432/seabattle',
    CLIENT_ORIGIN: 'http://localhost:4173',
    APP_URL: 'http://localhost:4173',
    LOG_LEVEL: 'silent',
    API_VERSION: 'v1',
    JWT_ACCESS_SECRET: 'socket-game-test-secret-at-least-32-characters',
    ACCESS_TOKEN_TTL_SECONDS: 900,
    REFRESH_TOKEN_TTL_DAYS: 7,
    MAIL_PROVIDER: 'console',
    MAIL_FROM: 'Seabattle <no-reply@seabattle.local>',
    AUTH_BYPASS: false,
  },
}));

vi.mock('./prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock('./services/game/game.service.js', () => ({
  cleanupExpiredRooms: vi.fn(),
  closeGame: vi.fn(),
  createGame: vi.fn(),
  finishGame: vi.fn(),
  getGameByRoomCode: vi.fn(),
  joinGame: vi.fn(),
  leavePendingGame: vi.fn(),
  startGame: vi.fn(),
  surrenderGame: vi.fn(),
}));

import { prisma } from './prisma.js';
import { createServerInstance } from './server.js';
import { cleanupExpiredRooms, createGame, joinGame, startGame, surrenderGame } from './services/game/game.service.js';

const JWT_ACCESS_SECRET = 'socket-game-test-secret-at-least-32-characters';
const HOST = { id: 'user-1', email: 'host@example.com', displayName: 'Host' };
const GUEST = { id: 'user-2', email: 'guest@example.com', displayName: 'Guest' };
const VALID_SHIPS = [
  { id: 9, x: 0, y: 0, orientation: 'horizontal' },
  { id: 7, x: 5, y: 0, orientation: 'horizontal' },
  { id: 8, x: 0, y: 2, orientation: 'horizontal' },
  { id: 4, x: 5, y: 2, orientation: 'horizontal' },
  { id: 5, x: 8, y: 2, orientation: 'horizontal' },
  { id: 6, x: 0, y: 4, orientation: 'vertical' },
  { id: 0, x: 3, y: 5, orientation: 'horizontal' },
  { id: 1, x: 6, y: 6, orientation: 'horizontal' },
  { id: 2, x: 9, y: 9, orientation: 'horizontal' },
  { id: 3, x: 3, y: 9, orientation: 'horizontal' },
];

function createGameState(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'game-1',
    roomCode: 'ABC23456',
    player1Id: HOST.id,
    player2Id: null,
    winnerId: null,
    status: 'PENDING',
    startedAt: null,
    finishedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    player1: HOST,
    player2: null,
    winner: null,
    ...overrides,
  };
}

function emitAck<T>(client: Socket, event: string, payload?: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    client.emit(event, payload, (response: SocketAck<T>) => {
      if (response.success) {
        resolve(response.data);
      } else {
        reject(new Error(response.message));
      }
    });
  });
}

function onceEvent<T>(client: Socket, event: string): Promise<T> {
  return new Promise((resolve) => {
    client.once(event, (data: T) => resolve(data));
  });
}

function countShips(view: PlayerGameView['ownField']): number {
  return view.rows.flatMap((row) => row.cells).filter((cell) => cell.ship !== -1).length;
}

async function createStartedGame(host: Socket, guest: Socket): Promise<[PlayerGameView, PlayerGameView]> {
  await emitAck<RoomView>(host, 'room:create');
  await emitAck<RoomView>(guest, 'room:join', { roomCode: 'ABC23456' });
  await emitAck<RoomView>(host, 'room:ready', { roomCode: 'ABC23456', ready: true });
  await emitAck<RoomView>(guest, 'room:ready', { roomCode: 'ABC23456', ready: true });

  const hostState = onceEvent<PlayerGameView>(host, 'game:state');
  const guestState = onceEvent<PlayerGameView>(guest, 'game:state');
  const placementStarted = await emitAck<RoomView>(host, 'room:start', { roomCode: 'ABC23456' });

  expect(placementStarted.status).toBe('PENDING');
  expect(placementStarted.placement).not.toBeNull();

  await emitAck<RoomView>(host, 'room:placement', { roomCode: 'ABC23456', ships: VALID_SHIPS });
  const started = await emitAck<RoomView>(guest, 'room:placement', {
    roomCode: 'ABC23456',
    ships: VALID_SHIPS,
  });

  expect(started.status).toBe('IN_PROGRESS');
  return Promise.all([hostState, guestState]);
}

describe('socket game with two clients', () => {
  let server: ReturnType<typeof createServerInstance>;
  let port: number;
  let clients: Socket[];

  beforeEach(async () => {
    vi.clearAllMocks();
    clients = [];
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ emailVerifiedAt: new Date() } as never);
    vi.mocked(createGame).mockResolvedValue(createGameState() as never);
    vi.mocked(joinGame).mockResolvedValue(createGameState({ player2Id: GUEST.id, player2: GUEST }) as never);
    vi.mocked(startGame).mockResolvedValue(
      createGameState({
        player2Id: GUEST.id,
        player2: GUEST,
        status: 'IN_PROGRESS',
        startedAt: new Date(),
        expiresAt: null,
      }) as never,
    );
    vi.mocked(surrenderGame).mockImplementation(
      async (_gameId: string, loserId: string) =>
        createGameState({
          player2Id: GUEST.id,
          player2: GUEST,
          status: 'FORFEITED',
          winnerId: loserId === HOST.id ? GUEST.id : HOST.id,
          finishedAt: new Date(),
          expiresAt: null,
        }) as never,
    );
    vi.mocked(cleanupExpiredRooms).mockResolvedValue(0);

    server = createServerInstance();
    port = await server.start(0);
  });

  afterEach(async () => {
    for (const client of clients) {
      client.disconnect();
    }

    await server.stop();
  });

  async function connect(userId: string): Promise<Socket> {
    const token = jwt.sign({ userId }, JWT_ACCESS_SECRET, { expiresIn: '1h' });
    const client = ClientIo(`http://localhost:${port}`, {
      auth: { token },
      transports: ['websocket'],
      forceNew: true,
    });
    clients.push(client);

    await new Promise<void>((resolve, reject) => {
      client.on('connect', () => resolve());
      client.on('connect_error', reject);
    });

    return client;
  }

  it('plays a turn with private per-player views', async () => {
    const host = await connect(HOST.id);
    const guest = await connect(GUEST.id);
    const [hostView, guestView] = await createStartedGame(host, guest);

    expect(hostView.game.currentTurnUserId).toBe(HOST.id);
    expect(countShips(hostView.ownField)).toBe(20);
    expect(countShips(hostView.enemyField)).toBe(0);
    expect(countShips(guestView.ownField)).toBe(20);
    expect(countShips(guestView.enemyField)).toBe(0);

    await expect(emitAck(guest, 'game:shot', { roomCode: 'ABC23456', x: 0, y: 0 })).rejects.toThrow('Not your turn');

    const allGuestCells = guestView.ownField.rows.flatMap((row) => row.cells);
    const target = allGuestCells.find(
      (cell) => cell.ship !== -1 && allGuestCells.filter((candidate) => candidate.ship === cell.ship).length > 1,
    )!;
    const hostAfterShot = onceEvent<PlayerGameView>(host, 'game:state');
    const guestAfterShot = onceEvent<PlayerGameView>(guest, 'game:state');
    const shot = await emitAck<{ cell: { state: string } }>(host, 'game:shot', {
      roomCode: 'ABC23456',
      x: target.x,
      y: target.y,
    });

    expect(shot.cell.state).toBe('hit');

    const [hostNext, guestNext] = await Promise.all([hostAfterShot, guestAfterShot]);
    expect(hostNext.game.currentTurnUserId).toBe(HOST.id);
    expect(hostNext.enemyField.rows[target.x].cells[target.y].state).toBe('hit');
    expect(hostNext.enemyField.rows[target.x].cells[target.y].ship).toBe(-1);
    expect(guestNext.ownField.rows[target.x].cells[target.y].state).toBe('hit');
    expect(countShips(hostNext.enemyField)).toBe(0);
  });

  it('pauses on disconnect, resumes on reconnect and finishes on surrender', async () => {
    const host = await connect(HOST.id);
    const guest = await connect(GUEST.id);
    await createStartedGame(host, guest);

    const pausedEvent = onceEvent<PlayerGameView>(host, 'game:state');
    guest.disconnect();
    const paused = await pausedEvent;
    expect(paused.game.pausedUserId).toBe(GUEST.id);
    expect(paused.game.turnDeadline).toBeNull();

    const reconnectedGuest = await connect(GUEST.id);
    const hostResumedEvent = onceEvent<PlayerGameView>(host, 'game:state');
    const guestResumedEvent = onceEvent<PlayerGameView>(reconnectedGuest, 'game:state');
    await emitAck<RoomView>(reconnectedGuest, 'room:reconnect', { roomCode: 'ABC23456' });

    const [hostResumed, guestResumed] = await Promise.all([hostResumedEvent, guestResumedEvent]);
    expect(hostResumed.game.pausedUserId).toBeNull();
    expect(guestResumed.game.pausedUserId).toBeNull();
    expect(guestResumed.game.turnDeadline).not.toBeNull();
    expect(countShips(guestResumed.ownField)).toBe(20);

    const finalRoomState = onceEvent<RoomView>(host, 'room:state');
    await emitAck<RoomView>(reconnectedGuest, 'room:surrender', { roomCode: 'ABC23456' });

    const finalView = await finalRoomState;
    expect(finalView.status).toBe('FORFEITED');
    expect(finalView.winnerId).toBe(HOST.id);
    expect(surrenderGame).toHaveBeenCalledWith(
      'game-1',
      GUEST.id,
      expect.objectContaining({
        player1: expect.objectContaining({ shots: 0, hits: 0, misses: 0 }),
        player2: expect.objectContaining({ shots: 0, hits: 0, misses: 0 }),
      }),
    );
  });
});
