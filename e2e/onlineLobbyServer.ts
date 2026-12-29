import type { Page } from '@playwright/test';
import type { FieldView, PlayerGameView, RoomView, ShotResult, SocketAck } from '@seabattle/game-protocol';

import { GAME_EVENTS } from '@seabattle/game-protocol';
import { createServer } from 'node:http';
import { Server } from 'socket.io';

import { createFieldView, createPlayerGameView, LOBBY_GUEST, LOBBY_HOST } from '../src/test/onlineLobbyTestUtils';

const DEFAULT_WS_URL = 'ws://127.0.0.1:3002';

declare global {
  interface Window {
    seabattleWsUrl?: string;
  }
}
const STORAGE_KEY = 'seabattle.auth.tokens';
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
};

export const ONLINE_HOST = {
  id: 'user-1',
  email: 'alice@example.com',
  displayName: 'Alice',
  emailVerified: true,
};

export const ONLINE_GUEST = {
  id: 'user-2',
  email: 'bob@example.com',
  displayName: 'Bob',
  emailVerified: true,
};

type User = typeof ONLINE_HOST;
type Ack = (response: SocketAck<RoomView>) => void;
type ShotAck = (response: SocketAck<ShotResult>) => void;

export async function seedOnlineUser(page: Page, user: User, wsUrl: string = DEFAULT_WS_URL): Promise<void> {
  await page.addInitScript(
    ({ key, tokens, wsUrl: socketUrl }) => {
      window.localStorage.setItem(key, JSON.stringify(tokens));
      window.seabattleWsUrl = socketUrl;
    },
    {
      key: STORAGE_KEY,
      tokens: { accessToken: user.id, refreshToken: `refresh-${user.id}` },
      wsUrl,
    },
  );

  await page.route('http://localhost:3001/api/v1/auth/me', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    await route.fulfill({
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: true, data: user }),
    });
  });
}

export async function startOnlineLobbyServer(
  placementTimeoutMs = 60_000,
): Promise<{ close: () => Promise<void>; wsUrl: string }> {
  const httpServer = createServer();
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });
  let view = createRoomView([LOBBY_HOST]);
  let gameViews = new Map<string, PlayerGameView>();
  let placementDeadline: string | null = null;
  const readyPlayerIds = new Set<string>();
  let placementTimeout: NodeJS.Timeout | null = null;

  io.use((socket, next) => {
    const token = socket.handshake.auth.token;

    if (token !== ONLINE_HOST.id && token !== ONLINE_GUEST.id) {
      next(new Error('Unauthorized'));
      return;
    }

    socket.data.userId = token;
    next();
  });

  io.on('connection', (socket) => {
    socket.join(socket.data.userId as string);
    socket.on('room:create', (_payload: unknown, ack: Ack) => {
      view = createRoomView([LOBBY_HOST]);
      socket.join(view.roomCode);
      ack({ success: true, data: view });
      io.to(view.roomCode).emit('room:state', view);
    });

    socket.on('room:join', (payload: { roomCode: string }, ack: Ack) => {
      if (payload.roomCode !== view.roomCode) {
        ack({ success: false, message: 'Room not found' });
        return;
      }

      view = createRoomView([LOBBY_HOST, LOBBY_GUEST]);
      socket.join(view.roomCode);
      ack({ success: true, data: view });
      io.to(view.roomCode).emit('room:state', view);
    });

    socket.on('room:ready', (payload: { ready: boolean }, ack: Ack) => {
      view = {
        ...view,
        players: view.players.map((player) =>
          player.id === socket.data.userId ? { ...player, ready: payload.ready } : player,
        ),
      };
      ack({ success: true, data: view });
      io.to(view.roomCode).emit('room:state', view);
    });

    // oxlint-disable-next-line unicorn/consistent-function-scoping -- captures socket-scope state
    function startBattle(): void {
      if (placementTimeout !== null) {
        clearTimeout(placementTimeout);
        placementTimeout = null;
      }

      const startedAt = new Date().toISOString();
      const game = {
        roomCode: view.roomCode,
        status: 'IN_PROGRESS' as const,
        currentTurnUserId: ONLINE_HOST.id,
        turnDeadline: null,
        winnerId: null,
        message: 'Ходит Alice',
        players: [
          { id: ONLINE_HOST.id, displayName: ONLINE_HOST.displayName, kills: 0, misses: 0 },
          { id: ONLINE_GUEST.id, displayName: ONLINE_GUEST.displayName, kills: 0, misses: 0 },
        ],
        pausedUserId: null,
        reconnectDeadline: null,
      };
      gameViews = new Map([
        [ONLINE_HOST.id, createPlayerGameView({ game, ownField: createFieldView(), enemyField: createFieldView() })],
        [ONLINE_GUEST.id, createPlayerGameView({ game, ownField: createFieldView(), enemyField: createFieldView() })],
      ]);
      view = { ...view, status: 'IN_PROGRESS', placement: null, startedAt, game };
      io.to(view.roomCode).emit('room:state', view);

      for (const [userId, playerView] of gameViews) {
        io.to(userId).emit(GAME_EVENTS.STATE, playerView);
      }
    }

    socket.on('room:start', (_payload: unknown, ack: Ack) => {
      readyPlayerIds.clear();
      if (placementTimeout !== null) {
        clearTimeout(placementTimeout);
      }
      placementDeadline = new Date(Date.now() + placementTimeoutMs).toISOString();
      view = { ...view, status: 'PENDING', placement: { deadline: placementDeadline, readyPlayerIds: [] } };
      ack({ success: true, data: view });
      io.to(view.roomCode).emit('room:state', view);
      placementTimeout = setTimeout(startBattle, placementTimeoutMs);
    });

    socket.on('room:placement', (_payload: unknown, ack: Ack) => {
      const userId = socket.data.userId as string;

      if (view.status !== 'PENDING' || view.placement === null) {
        ack({ success: false, message: 'Placement phase is not active' });
        return;
      }

      readyPlayerIds.add(userId);
      view = {
        ...view,
        placement: { deadline: view.placement.deadline, readyPlayerIds: [...readyPlayerIds] },
      };
      ack({ success: true, data: view });
      io.to(view.roomCode).emit('room:state', view);

      if (readyPlayerIds.has(ONLINE_HOST.id) && readyPlayerIds.has(ONLINE_GUEST.id)) {
        startBattle();
      }
    });

    socket.on('game:shot', (payload: { x: number; y: number }, ack: ShotAck) => {
      const currentView = gameViews.get(socket.data.userId as string);
      if (currentView === undefined) {
        ack({ success: false, message: 'Game is not in progress' });
        return;
      }

      const otherUserId = socket.data.userId === ONLINE_HOST.id ? ONLINE_GUEST.id : ONLINE_HOST.id;
      const otherView = gameViews.get(otherUserId);

      currentView.enemyField = markMiss(currentView.enemyField, payload.x, payload.y);
      if (otherView !== undefined) {
        otherView.ownField = markMiss(otherView.ownField, payload.x, payload.y);
      }

      for (const [userId, playerView] of gameViews) {
        playerView.game = { ...playerView.game, currentTurnUserId: otherUserId };
        io.to(userId).emit(GAME_EVENTS.STATE, playerView);
      }

      view = { ...view, game: view.game === null ? null : { ...view.game, currentTurnUserId: otherUserId } };
      io.to(view.roomCode).emit('room:state', view);
      ack({
        success: true,
        data: { cell: { x: payload.x, y: payload.y, state: 'miss' }, message: 'Промахнулся', view: currentView },
      });
    });

    socket.on('room:reconnect', (_payload: unknown, ack: Ack) => {
      view = {
        ...view,
        players: view.players.map((player) =>
          player.id === socket.data.userId ? { ...player, connected: true } : player,
        ),
      };
      ack({ success: true, data: view });
      io.to(view.roomCode).emit('room:state', view);

      const playerView = gameViews.get(socket.data.userId as string);
      if (playerView !== undefined) {
        socket.emit(GAME_EVENTS.STATE, playerView);
      }
    });
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });

  const address = httpServer.address() as { port: number };

  return {
    wsUrl: `ws://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve) => {
        if (placementTimeout !== null) {
          clearTimeout(placementTimeout);
          placementTimeout = null;
        }
        io.close(() => resolve());
      }),
  };
}

function createRoomView(players: RoomView['players']): RoomView {
  return {
    roomCode: 'ABC23456',
    status: 'PENDING',
    players,
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: null,
    game: null,
    placement: null,
  };
}

function markMiss(field: FieldView, x: number, y: number): FieldView {
  return {
    ...field,
    rows: field.rows.map((row) => ({
      ...row,
      cells: row.cells.map((cell) => (cell.x === x && cell.y === y ? { ...cell, state: 'miss' as const } : cell)),
    })),
  };
}
