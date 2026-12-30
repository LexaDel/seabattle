import type { PreparedPlacement } from '@seabattle/game-core';

import { PrismaPg } from '@prisma/adapter-pg';
import { createField, createShips, listOfShip, ORIENTATION, placeShip, SIZE_FIELD } from '@seabattle/game-core';
import {
  battleInviteEventPayloadSchema,
  battleInviteSyncResultSchema,
  type BattleInviteView,
  ERROR_CODES,
  FRIENDS_EVENTS,
  friendsPresenceUpdatedSchema,
  GAME_EVENTS,
  friendRequestEventPayloadSchema,
  type FriendRequestEventPayload,
  friendsFriendRemovedPayloadSchema,
  INVITE_EVENTS,
  type PlayerGameView,
  type RoomView,
  ROOM_EVENTS,
  type ShotResult,
  type SocketAck,
  toPlacementPayload,
  userRoom,
} from '@seabattle/game-protocol';
import jwt from 'jsonwebtoken';
import { createServer as createHttpServer } from 'node:http';
import { Pool } from 'pg';
import { Server as IoServer } from 'socket.io';
import { io as ClientIo, type Socket as ClientSocket } from 'socket.io-client';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BackfillStore, BackfillTransaction, LegacyGameBatchSource } from './services/backfill/index.js';
import type { LiveMatchData } from './services/game/liveMatch.js';

import { env } from './config/env.js';
import { PrismaClient, type Prisma } from './generated/prisma/client.js';
import { prisma } from './prisma.js';
import { createServerInstance } from './server.js';
import { getExtendedStats } from './services/analytics/extendedStats/getExtendedStats.js';
import { getMatchDetail, getMatchHistory, reportAiMatch } from './services/analytics/history/index.js';
import {
  createPrismaBackfillStore,
  createPrismaReconciliationSource,
  runBackfill,
  runBackfillDryRun,
  runBackfillReconciliation,
} from './services/backfill/index.js';
import {
  acceptFriendRequest,
  declineFriendRequest,
  getFriendsOverview,
  removeFriend,
  sendFriendRequest,
  setPresenceMode,
} from './services/friends/index.js';
import { finishGame, surrenderGame } from './services/game/game.service.js';
import { InviteService } from './services/invites/index.js';
import { PresenceService } from './services/presence/index.js';
import { getRatingLeaderboard } from './services/rating/getRatingLeaderboard.js';
import { calculateRatingDeltas } from './services/rating/rating.js';
import { RoomService } from './services/room/room.service.js';
import { registerSocketHandlers } from './socket.js';

function signSocketToken(userId: string): string {
  return jwt.sign({ userId }, env.JWT_ACCESS_SECRET, { expiresIn: '5m' });
}

async function openAuthedSocket(port: number, userId: string): Promise<ClientSocket> {
  const client = ClientIo(`http://127.0.0.1:${port}`, {
    auth: { token: signSocketToken(userId) },
    autoConnect: false,
    reconnection: false,
  });

  await new Promise<void>((resolve, reject) => {
    client.once('connect', () => resolve());
    client.once('connect_error', (error) => reject(error));
    client.connect();
  });

  return client;
}

function emitSocketAck<T>(socket: ClientSocket, event: string, payload?: unknown): Promise<SocketAck<T>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting socket ack for ${event}`)), 10_000);
    socket.emit(event, payload ?? {}, (response: SocketAck<T>) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

function unwrapSocketOk<T>(response: SocketAck<T>): T {
  if (!response.success) {
    throw new Error(`Expected socket success, got error: ${response.code ?? ''} ${response.message}`);
  }
  return response.data;
}

function expectSocketError(response: SocketAck<unknown>, code: string) {
  expect(response.success).toBe(false);
  if (response.success) {
    throw new Error(`Expected socket error ${code}`);
  }
  expect(response.code).toBe(code);
  return { code: response.code, message: response.message };
}

const sleepMs = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function readInviteStatus(inviteId: string) {
  const row = await prisma.battleInvite.findUnique({
    where: { id: inviteId },
    select: { status: true, version: true, respondedAt: true },
  });
  return row;
}

function makeLiveMatchData(): LiveMatchData {
  const cells: Array<{ x: number; y: number; state: 'empty'; shipId: null }> = [];

  for (let y = 0; y < 10; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      cells.push({ x, y, state: 'empty' as const, shipId: null });
    }
  }

  const createSide = (): LiveMatchData['player1'] => ({
    shots: 2,
    hits: 1,
    misses: 1,
    shipStats: [1, 2, 3, 4].map((shipSize) => ({ shipSize, count: 0 })),
    board: {
      version: 1,
      fieldSize: 10,
      cells: cells.map((cell) => ({ ...cell })),
      ships: [],
    },
  });

  return { player1: createSide(), player2: createSide() };
}

function coordKey(c: { x: number; y: number }): string {
  return `${c.x}:${c.y}`;
}

async function createInProgressStage5Game(id: string, player1Id: string, player2Id: string) {
  return prisma.game.create({
    data: {
      id,
      roomCode: `RC-${id}`,
      player1Id,
      player2Id,
      status: 'IN_PROGRESS',
      startedAt: new Date(Date.now() - 60_000),
      expiresAt: new Date(Date.now() + 600_000),
    },
  });
}

function buildStage5ScenarioBoard(options: {
  sunkShipIds: readonly number[];
  hitCoords: ReadonlyArray<{ x: number; y: number }>;
  missCoords: ReadonlyArray<{ x: number; y: number }>;
}): LiveMatchData['player1']['board'] {
  const { field } = makeStage5PreparedPlacement();
  const flatCells = field.flatMap((row) => row.cells.map((cell) => ({ x: cell.x, y: cell.y, ship: cell.ship })));
  const sunkIds = new Set(options.sunkShipIds);
  const hitKeys = new Set(options.hitCoords.map((c) => `${c.x}:${c.y}`));
  const missKeys = new Set(options.missCoords.map((c) => `${c.x}:${c.y}`));

  const cells: LiveMatchData['player1']['board']['cells'] = flatCells.map((cell) => {
    const shipId = cell.ship >= 0 ? cell.ship : null;
    const key = `${cell.x}:${cell.y}`;
    const state: LiveMatchData['player1']['board']['cells'][number]['state'] =
      shipId !== null && sunkIds.has(shipId) ? 'sunk' : hitKeys.has(key) ? 'hit' : missKeys.has(key) ? 'miss' : 'empty';
    return { x: cell.x, y: cell.y, state, shipId };
  });

  const ships = STAGE5_PLACEMENT_SEED.map(([id, size]) => ({
    id,
    size,
    sunk: sunkIds.has(id),
    cells: flatCells.filter((cell) => cell.ship === id).map(({ x, y }) => ({ x, y })),
  }));

  return { version: 1, fieldSize: SIZE_FIELD, cells, ships };
}

function makeStage5PartialFleetLiveData(): LiveMatchData {
  const { safeMissCells } = getStage5TargetCoordinates();
  const boardA = buildStage5ScenarioBoard({
    sunkShipIds: [],
    hitCoords: [{ x: 0, y: 0 }],
    missCoords: [safeMissCells[1]!, safeMissCells[2]!],
  });
  const boardB = buildStage5ScenarioBoard({
    sunkShipIds: [0],
    hitCoords: [],
    missCoords: [safeMissCells[0]!],
  });

  return {
    player1: {
      shots: 2,
      hits: 1,
      misses: 1,
      shipStats: [
        { shipSize: 1, count: 1 },
        { shipSize: 2, count: 0 },
        { shipSize: 3, count: 0 },
        { shipSize: 4, count: 0 },
      ],
      board: boardA,
    },
    player2: {
      shots: 3,
      hits: 1,
      misses: 2,
      shipStats: [
        { shipSize: 1, count: 0 },
        { shipSize: 2, count: 0 },
        { shipSize: 3, count: 0 },
        { shipSize: 4, count: 0 },
      ],
      board: boardB,
    },
  };
}

function createGameDryRunSource(): LegacyGameBatchSource {
  return {
    readBatch: async (cursor, limit) =>
      prisma.game.findMany({
        where: cursor === null ? undefined : { id: { gt: cursor } },
        orderBy: { id: 'asc' },
        take: limit,
        select: {
          id: true,
          status: true,
          player1Id: true,
          player2Id: true,
          winnerId: true,
          startedAt: true,
          finishedAt: true,
        },
      }),
  };
}

function makeRichBoardJson(): Prisma.InputJsonValue {
  const cells: Array<{ x: number; y: number; state: string; shipId: number | null }> = [];

  for (let y = 0; y < 10; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      let state = 'empty';
      let shipId: number | null = null;

      if (y === 0 && x < 2) {
        state = 'sunk';
        shipId = 1;
      } else if (y === 1 && x < 3) {
        shipId = 2;
        state = x === 0 ? 'hit' : 'empty';
      } else if (x === 5 && y === 5) {
        state = 'miss';
      }

      cells.push({ x, y, state, shipId });
    }
  }

  return {
    version: 1,
    fieldSize: 10,
    cells,
    ships: [
      {
        id: 1,
        size: 2,
        sunk: true,
        cells: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
      },
      {
        id: 2,
        size: 3,
        sunk: false,
        cells: [
          { x: 0, y: 1 },
          { x: 1, y: 1 },
          { x: 2, y: 1 },
        ],
      },
    ],
  } as unknown as Prisma.InputJsonValue;
}

async function seedStage3Match(input: {
  id: string;
  source: 'LIVE' | 'BACKFILL';
  status: 'FINISHED' | 'FORFEITED';
  p1: string;
  p2: string;
  winner: string;
  startedAt: Date | null;
  finishedAt: Date;
  withLiveData: boolean;
}): Promise<void> {
  await prisma.game.create({
    data: {
      id: input.id,
      roomCode: `RC-${input.id}`,
      player1Id: input.p1,
      player2Id: input.p2,
      winnerId: input.winner,
      status: input.status,
      startedAt: input.startedAt,
      finishedAt: input.finishedAt,
    },
  });

  const durationSec = input.startedAt
    ? Math.floor((input.finishedAt.getTime() - input.startedAt.getTime()) / 1000)
    : null;

  const makeParticipant = (
    userId: string,
    side: 'PLAYER1' | 'PLAYER2',
  ): Prisma.MatchParticipantUncheckedCreateWithoutMatchInput => {
    const won = userId === input.winner;
    const counts = side === 'PLAYER1' ? [1, 2, 3, 4] : [0, 1, 0, 2];
    const delta = won ? 16 : -16;

    if (!input.withLiveData) {
      return {
        userId,
        side,
        result: won ? 'WIN' : 'LOSS',
        shots: null,
        hits: null,
        misses: null,
        ratingEligible: false,
        ratingBefore: null,
        ratingAfter: null,
        ratingDelta: null,
        finishedAt: input.finishedAt,
        hasShots: false,
        hasShipStats: false,
        hasBoards: false,
        hasRating: false,
      };
    }

    const shots = side === 'PLAYER1' ? 20 : 12;
    const hits = side === 'PLAYER1' ? 10 : 4;

    return {
      userId,
      side,
      result: won ? 'WIN' : 'LOSS',
      shots,
      hits,
      misses: shots - hits,
      ratingEligible: true,
      ratingBefore: 1000,
      ratingAfter: 1000 + delta,
      ratingDelta: delta,
      finishedAt: input.finishedAt,
      hasShots: true,
      hasShipStats: true,
      hasBoards: true,
      hasRating: true,
      shipStats: {
        create: counts.map((count, index) => ({ shipSize: index + 1, count })),
      },
      snapshot: {
        create: {
          fieldOwnerSide: side,
          schemaVersion: 1,
          board: makeRichBoardJson(),
        },
      },
    };
  };

  await prisma.match.create({
    data: {
      id: input.id,
      gameId: input.id,
      mode: 'ONLINE',
      status: input.status,
      startedAt: input.startedAt,
      finishedAt: input.finishedAt,
      durationSec,
      dataVersion: 1,
      source: input.source,
      participants: {
        create: [makeParticipant(input.p1, 'PLAYER1'), makeParticipant(input.p2, 'PLAYER2')],
      },
    },
  });
}

async function seedStage3CoreDataset() {
  const u1 = 's3-aaa-alice';
  const u2 = 's3-bbb-bob';
  const u3 = 's3-ccc-carol';
  const u4 = 's3-ddd-unranked';

  await prisma.user.createMany({
    data: [
      {
        id: u1,
        email: 's3-alice@example.com',
        passwordHash: 'hash',
        displayName: 'Alice',
        emailVerifiedAt: new Date(),
        wins: 2,
        losses: 2,
      },
      {
        id: u2,
        email: 's3-bob@example.com',
        passwordHash: 'hash',
        displayName: 'Bob',
        emailVerifiedAt: new Date(),
        wins: 3,
        losses: 1,
      },
      {
        id: u3,
        email: 's3-carol@example.com',
        passwordHash: 'hash',
        displayName: 'Carol',
        emailVerifiedAt: new Date(),
        wins: 1,
        losses: 0,
      },
      {
        id: u4,
        email: 's3-unranked@example.com',
        passwordHash: 'hash',
        displayName: 'NoRating',
        emailVerifiedAt: new Date(),
        wins: 5,
        losses: 3,
      },
    ],
  });

  await seedStage3Match({
    id: 's3-match-1',
    source: 'BACKFILL',
    status: 'FINISHED',
    p1: u1,
    p2: u2,
    winner: u2,
    startedAt: new Date('2026-11-05T09:55:00.000Z'),
    finishedAt: new Date('2026-11-05T10:00:00.000Z'),
    withLiveData: false,
  });
  await seedStage3Match({
    id: 's3-match-2-a',
    source: 'BACKFILL',
    status: 'FORFEITED',
    p1: u1,
    p2: u3,
    winner: u3,
    startedAt: null,
    finishedAt: new Date('2026-11-06T10:00:00.000Z'),
    withLiveData: false,
  });
  await seedStage3Match({
    id: 's3-match-2-b',
    source: 'BACKFILL',
    status: 'FINISHED',
    p1: u1,
    p2: u2,
    winner: u1,
    startedAt: new Date('2026-11-06T09:50:00.000Z'),
    finishedAt: new Date('2026-11-06T10:00:00.000Z'),
    withLiveData: false,
  });
  await seedStage3Match({
    id: 's3-match-4-live',
    source: 'LIVE',
    status: 'FINISHED',
    p1: u1,
    p2: u2,
    winner: u1,
    startedAt: new Date('2026-11-10T11:55:00.000Z'),
    finishedAt: new Date('2026-11-10T12:00:00.000Z'),
    withLiveData: true,
  });

  await prisma.ratingState.createMany({
    data: [
      { userId: u3, rating: 1080 },
      { userId: u1, rating: 1050 },
      { userId: u2, rating: 1050 },
    ],
  });

  return { u1, u2, u3, u4 };
}

function planContainsSeqScan(node: unknown, table: string): boolean {
  if (!node || typeof node !== 'object') {
    return false;
  }

  const record = node as Record<string, unknown>;

  if (record['Node Type'] === 'Seq Scan' && record['Relation Name'] === table) {
    return true;
  }

  return Object.values(record).some((value) =>
    Array.isArray(value) ? value.some((item) => planContainsSeqScan(item, table)) : planContainsSeqScan(value, table),
  );
}

async function captureRejection(promise: Promise<unknown>): Promise<Error> {
  return promise.then(
    () => {
      throw new Error('Expected rejection');
    },
    (error: unknown) => error as Error,
  );
}

function parsePrismaEventParams(raw: string): unknown[] {
  const value: unknown = JSON.parse(raw);
  return Array.isArray(value) ? value : [];
}

async function createUser(suffix: string, counters: { wins?: number; losses?: number } = {}) {
  return prisma.user.create({
    data: {
      email: `it-${suffix}@example.com`,
      passwordHash: 'hash',
      displayName: `it-${suffix}`,
      emailVerifiedAt: new Date(),
      wins: counters.wins ?? 0,
      losses: counters.losses ?? 0,
    },
  });
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  status?: number;
  code?: string;
  message?: string;
}

interface Stage5DataAvailability {
  shots: boolean;
  shipStats: boolean;
  boards: boolean;
  rating: boolean;
}

interface Stage5RatingTriple {
  before: number;
  after: number;
  delta: number;
}

interface Stage5MatchSummary {
  id: string;
  status: 'FINISHED' | 'FORFEITED';
  result: 'win' | 'loss';
  opponent: { userId: string; displayName: string };
  finishedAt: string;
  startedAt: string | null;
  durationSec: number | null;
  shots: number | null;
  hits: number | null;
  misses: number | null;
  accuracy: number | null;
  rating: Stage5RatingTriple | null;
  dataAvailability: Stage5DataAvailability;
}

interface Stage5BoardView {
  version: 1;
  fieldSize: number;
  cells: Array<{ x: number; y: number; state: 'empty' | 'miss' | 'hit' | 'sunk'; shipId: number | null }>;
  ships: Array<{ id: number; size: number; sunk: boolean; cells: Array<{ x: number; y: number }> }>;
}

interface Stage5ParticipantBlock {
  userId: string;
  displayName: string;
  result: 'win' | 'loss';
  shots: number | null;
  hits: number | null;
  misses: number | null;
  accuracy: number | null;
  rating: Stage5RatingTriple | null;
  shipStats: Record<'1' | '2' | '3' | '4', number> | null;
  dataAvailability: Stage5DataAvailability;
}

interface Stage5MatchDetail extends Omit<Stage5MatchSummary, 'opponent'> {
  you: Stage5ParticipantBlock;
  opponent: Stage5ParticipantBlock;
  boards: { own: Stage5BoardView | null; opponent: Stage5BoardView | null };
}

interface Stage5MatchHistory {
  items: Stage5MatchSummary[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface Stage5RatingList {
  items: Array<{
    rank: number;
    userId: string;
    displayName: string;
    rating: number;
    wins: number;
    losses: number;
    matchesPlayed: number;
  }>;
  pagination: { page: number; limit: number; total: number; totalPages: number };
  me: {
    ranked: boolean;
    rank: number | null;
    rating: number | null;
    wins: number;
    losses: number;
    matchesPlayed: number;
  };
}

interface Stage5ExtendedStats {
  matches: number;
  wins: number;
  losses: number;
  winRate: number | null;
  avgAccuracy: number | null;
  currentStreak: { result: 'win' | 'loss'; length: number } | null;
  bestStreak: { result: 'win' | 'loss'; length: number } | null;
  matchesByDay: Array<{ date: string; count: number }>;
  shipsSunk: Record<'1' | '2' | '3' | '4', number> | null;
  previousPeriod: null;
}

interface Stage5FriendRequest {
  id: string;
  sender: { userId: string; displayName: string };
  receiver: { userId: string; displayName: string };
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
  createdAt: string;
  updatedAt: string;
  respondedAt: string | null;
}

interface Stage5FriendsOverview {
  friends: Array<{ userId: string; displayName: string; online: boolean }>;
  incoming: Stage5FriendRequest[];
  outgoing: Stage5FriendRequest[];
}

const STAGE5_PLACEMENT_SEED: ReadonlyArray<readonly [number, number, number, number, ORIENTATION]> = [
  [9, 4, 0, 0, ORIENTATION.HORIZONTAL],
  [8, 3, 5, 0, ORIENTATION.VERTICAL],
  [7, 3, 0, 2, ORIENTATION.HORIZONTAL],
  [6, 2, 0, 4, ORIENTATION.VERTICAL],
  [5, 2, 7, 2, ORIENTATION.HORIZONTAL],
  [4, 2, 7, 0, ORIENTATION.HORIZONTAL],
  [0, 1, 0, 7, ORIENTATION.HORIZONTAL],
  [1, 1, 2, 7, ORIENTATION.HORIZONTAL],
  [2, 1, 4, 7, ORIENTATION.HORIZONTAL],
  [3, 1, 6, 7, ORIENTATION.HORIZONTAL],
];

function makeStage5PreparedPlacement(): PreparedPlacement {
  const field = createField(SIZE_FIELD);
  const ships = createShips(listOfShip);

  for (const [id, size, x, y, orientation] of STAGE5_PLACEMENT_SEED) {
    if (!placeShip(field, id, size, { x, y, orientation })) {
      throw new Error(`Stage5 placement seed ship ${id} failed to place`);
    }
  }

  return { field, ships };
}

function getStage5TargetCoordinates() {
  const { field } = makeStage5PreparedPlacement();
  const allCells = field.flatMap((row) => row.cells.map((cell) => ({ x: cell.x, y: cell.y, ship: cell.ship })));
  const shipCells = allCells
    .filter((cell) => cell.ship >= 0)
    .map(({ x, y }) => ({ x, y }))
    .toSorted((left, right) => (left.x !== right.x ? left.x - right.x : left.y - right.y));

  if (shipCells.length !== 20) {
    throw new Error(`Expected 20 ship cells in fixture, got ${shipCells.length}`);
  }

  const isFarFromAnyShip = (point: { x: number; y: number }) =>
    allCells
      .filter((cell) => cell.ship >= 0)
      .every((cell) => Math.max(Math.abs(point.x - cell.x), Math.abs(point.y - cell.y)) >= 2);

  const safeMissCells: Array<{ x: number; y: number }> = [];
  for (let x = 0; x < SIZE_FIELD; x += 1) {
    for (let y = 0; y < SIZE_FIELD; y += 1) {
      const candidate = { x, y };
      if (isFarFromAnyShip(candidate) && !safeMissCells.some((c) => c.x === x && c.y === y)) {
        safeMissCells.push(candidate);
      }
    }
  }

  if (safeMissCells.length < 6) {
    throw new Error(`Expected at least 6 safe open-water cells, got ${safeMissCells.length}`);
  }

  const size1ShipCell = shipCells.find((cell) => cell.x === 0 && cell.y === 7);
  if (!size1ShipCell) {
    throw new Error('Expected size-1 ship cell (0, 7) in fixture');
  }

  return { allShipCells: shipCells, safeMissCells, size1ShipCell };
}

function trackGameStates(socket: ClientSocket): PlayerGameView[] {
  const list: PlayerGameView[] = [];
  socket.on(GAME_EVENTS.STATE, (view: PlayerGameView) => list.push(view));
  return list;
}

function expectNoPrivateFriendFields(value: unknown, path = 'payload'): void {
  const forbidden = new Set(['email', 'emailVerified', 'passwordHash', 'password_hash', 'presenceMode']);
  if (Array.isArray(value)) {
    value.forEach((item, index) => expectNoPrivateFriendFields(item, `${path}[${index}]`));
    return;
  }
  if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (forbidden.has(key)) {
        throw new Error(`Forbidden private field ${path}.${key}`);
      }
      expectNoPrivateFriendFields(child, `${path}.${key}`);
    }
  }
}

async function befriendUsers(aId: string, bId: string): Promise<void> {
  const [userLowId, userHighId] = aId < bId ? [aId, bId] : [bId, aId];
  await prisma.friendship.create({ data: { userLowId, userHighId } });
}

async function progressRoomToInProgress(
  roomCode: string,
  hostClient: ClientSocket,
  guestClient: ClientSocket,
): Promise<RoomView> {
  unwrapSocketOk(await emitSocketAck<RoomView>(hostClient, ROOM_EVENTS.READY, { roomCode, ready: true }));
  unwrapSocketOk(await emitSocketAck<RoomView>(guestClient, ROOM_EVENTS.READY, { roomCode, ready: true }));
  const started = unwrapSocketOk(await emitSocketAck<RoomView>(hostClient, ROOM_EVENTS.START, { roomCode }));
  expect(started.placement).not.toBeNull();

  unwrapSocketOk(
    await emitSocketAck<RoomView>(
      hostClient,
      ROOM_EVENTS.PLACEMENT,
      toPlacementPayload(roomCode, makeStage5PreparedPlacement()),
    ),
  );
  const placed = unwrapSocketOk(
    await emitSocketAck<RoomView>(
      guestClient,
      ROOM_EVENTS.PLACEMENT,
      toPlacementPayload(roomCode, makeStage5PreparedPlacement()),
    ),
  );
  expect(placed.status).toBe('IN_PROGRESS');
  return placed;
}

async function fetchFriendsHttp<T>(
  port: number,
  method: string,
  path: string,
  userId: string,
  body?: unknown,
): Promise<{ status: number; cacheControl: string | null; data: T; raw: unknown }> {
  const headers: Record<string, string> = { Authorization: `Bearer ${signSocketToken(userId)}` };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`http://127.0.0.1:${port}/api/v1${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  const raw: unknown = text ? JSON.parse(text) : null;
  const envelope = raw as ApiEnvelope<T> | null;
  return {
    status: res.status,
    cacheControl: res.headers.get('cache-control'),
    data: envelope?.data as T,
    raw,
  };
}

describe('prisma', { timeout: 30_000 }, () => {
  beforeEach(async () => {
    await prisma.$transaction([
      prisma.battleInvite.deleteMany(),
      prisma.friendRequest.deleteMany(),
      prisma.friendship.deleteMany(),
      prisma.backfillCheckpoint.deleteMany(),
      prisma.match.deleteMany(),
      prisma.game.deleteMany(),
      prisma.ratingState.deleteMany(),
      prisma.emailToken.deleteMany(),
      prisma.session.deleteMany(),
      prisma.user.deleteMany(),
    ]);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('persists non-ranked AI match idempotently, exposes it in history and keeps online stats and reconciliation intact', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'ai-history@example.com',
        passwordHash: 'hash',
        displayName: 'AiHistoryTester',
        emailVerifiedAt: new Date(),
      },
    });
    const otherUser = await prisma.user.create({
      data: {
        email: 'ai-history-other@example.com',
        passwordHash: 'hash',
        displayName: 'AiHistoryOther',
        emailVerifiedAt: new Date(),
      },
    });

    const board = {
      version: 1 as const,
      fieldSize: 10,
      cells: Array.from({ length: 100 }, (_, index) => ({
        x: Math.floor(index / 10),
        y: index % 10,
        state: 'empty' as const,
        shipId: null,
      })),
      ships: [],
    };
    const side = {
      shots: 20,
      hits: 8,
      misses: 12,
      shipStats: [
        { shipSize: 1, count: 2 },
        { shipSize: 2, count: 1 },
        { shipSize: 3, count: 1 },
        { shipSize: 4, count: 0 },
      ],
      board,
    };
    const clientMatchId = '4d3c2b1a-9988-4a7b-8c6d-5e4f3a2b1c0d';
    const payload = {
      clientMatchId,
      aiDifficulty: 'easy' as const,
      startedAt: '2026-12-30T10:00:00.000Z',
      finishedAt: '2026-12-30T10:06:00.000Z',
      result: 'win' as const,
      you: side,
      ai: side,
    };

    const created = await reportAiMatch(user.id, payload, prisma);
    expect(created.created).toBe(true);
    const replay = await reportAiMatch(user.id, payload, prisma);
    expect(replay).toEqual({ id: created.id, created: false });
    expect(await prisma.match.count()).toBe(1);
    await expect(reportAiMatch(otherUser.id, payload, prisma)).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
    });

    expect(await prisma.ratingState.count()).toBe(0);
    expect(await prisma.ratingChange.count()).toBe(0);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({ wins: 0, losses: 0 });

    const history = await getMatchHistory(user.id, { page: 1, limit: 20 }, prisma);
    expect(history.pagination).toMatchObject({ total: 1, totalPages: 1 });
    expect(history.items[0]).toMatchObject({
      id: created.id,
      mode: 'AI',
      aiDifficulty: 'easy',
      result: 'win',
      opponent: { userId: null },
    });

    const aiOnlyFilter = await getMatchHistory(user.id, { page: 1, limit: 20, mode: 'AI' }, prisma);
    expect(aiOnlyFilter.items).toHaveLength(1);
    const onlineOnlyFilter = await getMatchHistory(user.id, { page: 1, limit: 20, mode: 'ONLINE' }, prisma);
    expect(onlineOnlyFilter.items).toHaveLength(0);

    const detail = await getMatchDetail(user.id, created.id, prisma);
    expect(detail).toMatchObject({
      id: created.id,
      mode: 'AI',
      aiDifficulty: 'easy',
      result: 'win',
    });
    expect(detail.you.userId).toBe(user.id);
    expect(detail.opponent.userId).toBeNull();
    expect(detail.opponent.result).toBe('loss');
    expect(detail.boards.own?.cells).toHaveLength(100);
    expect(detail.boards.opponent?.cells).toHaveLength(0);

    const extended = await getExtendedStats(user.id, prisma);
    expect(extended.matches).toBe(0);

    const reconciliation = await runBackfillReconciliation(createPrismaReconciliationSource(prisma));
    expect(reconciliation.ok, JSON.stringify(reconciliation.invariants)).toBe(true);
  });

  it('connects to the database and performs basic CRUD', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'alice@example.com',
        passwordHash: 'hash',
        displayName: 'Alice',
      },
    });

    expect(user.email).toBe('alice@example.com');
    expect(user.displayName).toBe('Alice');
    expect(user.wins).toBe(0);
    expect(user.losses).toBe(0);

    const found = await prisma.user.findUnique({
      where: { email: 'alice@example.com' },
    });

    expect(found).not.toBeNull();
    expect(found?.displayName).toBe('Alice');
  });

  it('enforces unique constraints', async () => {
    await prisma.user.create({
      data: {
        email: 'bob@example.com',
        passwordHash: 'hash',
        displayName: 'Bob',
      },
    });

    await expect(
      prisma.user.create({
        data: {
          email: 'bob@example.com',
          passwordHash: 'hash2',
          displayName: 'Bob2',
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.user.create({
        data: {
          email: 'bob2@example.com',
          passwordHash: 'hash2',
          displayName: 'Bob',
        },
      }),
    ).rejects.toThrow();
  });

  it('does not attach the Prisma client to globalThis in production', async () => {
    const globalForPrisma = globalThis as unknown as { prisma?: typeof prisma };
    const previous = globalForPrisma.prisma;
    delete globalForPrisma.prisma;

    const originalNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    vi.resetModules();

    const { prisma: productionPrisma } = await import('./prisma.js');

    expect(productionPrisma).toBeDefined();
    expect(globalForPrisma.prisma).toBeUndefined();

    process.env.NODE_ENV = originalNodeEnv;
    if (previous) {
      globalForPrisma.prisma = previous;
    }
  });

  it('runs dry-run, backfill crash/resume, idempotent reruns, and reconciliation in PostgreSQL', async () => {
    const fixedNow = new Date('2026-12-29T12:00:00.000Z');
    const startedAt = new Date('2026-12-01T10:00:00.000Z');
    const finishedAt = new Date('2026-12-01T10:05:00.000Z');
    const userA = await createUser('bf-a', { wins: 3, losses: 0 });
    const userB = await createUser('bf-b', { wins: 0, losses: 3 });

    await prisma.game.createMany({
      data: [
        {
          id: 'bf-01',
          roomCode: 'RC-bf-01',
          player1Id: userA.id,
          player2Id: userB.id,
          status: 'FINISHED',
          winnerId: userA.id,
          startedAt,
          finishedAt,
        },
        {
          id: 'bf-02',
          roomCode: 'RC-bf-02',
          player1Id: userA.id,
          player2Id: userB.id,
          status: 'FORFEITED',
          winnerId: userA.id,
          startedAt,
          finishedAt,
        },
        {
          id: 'bf-03',
          roomCode: 'RC-bf-03',
          player1Id: userA.id,
          player2Id: userB.id,
          status: 'FINISHED',
          winnerId: userA.id,
          startedAt: null,
          finishedAt,
        },
        {
          id: 'bf-04',
          roomCode: 'RC-bf-04',
          player1Id: userA.id,
          player2Id: null,
          status: 'PENDING',
          winnerId: null,
          startedAt: null,
          finishedAt: null,
        },
        {
          id: 'bf-05',
          roomCode: 'RC-bf-05',
          player1Id: userA.id,
          player2Id: userB.id,
          status: 'FINISHED',
          winnerId: null,
          startedAt,
          finishedAt,
        },
        {
          id: 'bf-06',
          roomCode: 'RC-bf-06',
          player1Id: userA.id,
          player2Id: userA.id,
          status: 'FINISHED',
          winnerId: userA.id,
          startedAt,
          finishedAt,
        },
      ],
    });

    const dryRun = await runBackfillDryRun(createGameDryRunSource(), { batchSize: 2, now: fixedNow });

    expect(dryRun.readOnly).toBe(true);
    expect(dryRun.classification).toEqual({
      eligible: 3,
      skipUnfinished: 1,
      skipIncomplete: 1,
      conflict: 1,
    });
    expect(dryRun.batchesProcessed).toBe(3);
    expect(await prisma.match.count()).toBe(0);

    const store = createPrismaBackfillStore(prisma);
    let crashNextBatch = true;
    const flakyStore: BackfillStore = {
      getCheckpoint: (jobName) => store.getCheckpoint(jobName),
      saveCheckpoint: (checkpoint) => store.saveCheckpoint(checkpoint),
      runBatchTransaction: <T>(operation: (tx: BackfillTransaction) => Promise<T>): Promise<T> =>
        store.runBatchTransaction(async (tx) => {
          const result = await operation(tx);

          if (crashNextBatch) {
            crashNextBatch = false;
            throw new Error('Injected mid-batch failure');
          }

          return result;
        }),
    };

    const failed = await runBackfill(flakyStore, {
      batchSize: 2,
      maxRetries: 0,
      now: () => fixedNow,
    });

    expect(failed.status).toBe('FAILED');
    expect(failed.checkpoint.lastError).toBe('Error');
    expect(failed.checkpoint.cursor).toBeNull();
    expect(await prisma.match.count()).toBe(0);

    const resumed = await runBackfill(store, {
      batchSize: 2,
      maxRetries: 1,
      retryDelayMs: 1,
      sleep: async () => {},
      now: () => fixedNow,
    });

    expect(resumed.status).toBe('COMPLETED');
    expect(resumed.checkpoint).toMatchObject({
      status: 'COMPLETED',
      processed: 3,
      skipped: 2,
      conflicts: 1,
      lastError: null,
    });

    const persistedUsers = await prisma.user.findMany({
      where: { id: { in: [userA.id, userB.id] } },
      orderBy: { id: 'asc' },
    });
    const userACounters = persistedUsers.find((user) => user.id === userA.id);
    const userBCounters = persistedUsers.find((user) => user.id === userB.id);

    expect(userACounters).toMatchObject({ wins: 3, losses: 0 });
    expect(userBCounters).toMatchObject({ wins: 0, losses: 3 });

    const backfillMatches = await prisma.match.findMany({
      where: { source: 'BACKFILL' },
      include: {
        participants: {
          include: { shipStats: true, snapshot: true },
        },
        ratingChanges: true,
      },
    });

    expect(backfillMatches).toHaveLength(3);

    for (const match of backfillMatches) {
      expect(match.participants).toHaveLength(2);
      expect(match.ratingChanges).toHaveLength(0);

      for (const participant of match.participants) {
        expect(participant).toMatchObject({
          shots: null,
          hits: null,
          misses: null,
          ratingEligible: false,
          ratingBefore: null,
          ratingAfter: null,
          ratingDelta: null,
          hasShots: false,
          hasShipStats: false,
          hasBoards: false,
          hasRating: false,
        });
        expect(participant.shipStats).toHaveLength(0);
        expect(participant.snapshot).toBeNull();
      }
    }

    const withoutStart = backfillMatches.find((match) => match.gameId === 'bf-03');
    expect(withoutStart).toMatchObject({ startedAt: null, durationSec: null, status: 'FINISHED' });
    expect(await prisma.ratingState.count()).toBe(0);

    const repeated = await runBackfill(store, { batchSize: 2, now: () => fixedNow });
    expect(repeated.status).toBe('COMPLETED');
    expect(repeated.totals.processed).toBe(0);
    expect(await prisma.match.count()).toBe(3);

    const restarted = await runBackfill(store, {
      batchSize: 2,
      restart: true,
      now: () => fixedNow,
    });
    expect(restarted.status).toBe('COMPLETED');
    expect(restarted.totals.processed).toBe(0);
    expect(restarted.totals.reasons.existing_backfill_match).toBe(3);
    expect(await prisma.match.count()).toBe(3);

    const reconciliation = await runBackfillReconciliation(createPrismaReconciliationSource(prisma), {
      batchSize: 2,
      now: fixedNow,
    });

    expect(reconciliation.ok, JSON.stringify(reconciliation.invariants)).toBe(true);
    expect(reconciliation.usersCounters).toMatchObject({
      usersTotalWins: 3,
      usersTotalLosses: 3,
      historyTotalWins: 3,
      historyTotalLosses: 3,
      winsDelta: 0,
      lossesDelta: 0,
    });

    await prisma.user.update({
      where: { id: userA.id },
      data: { wins: { increment: 1 } },
    });

    const drifted = await runBackfillReconciliation(createPrismaReconciliationSource(prisma), {
      batchSize: 2,
      now: fixedNow,
    });

    expect(drifted.ok).toBe(false);
    expect(drifted.invariants.usersCountersMatchHistory).toBe(false);
    expect(drifted.usersCounters.winsDelta).toBe(1);
  });

  it('handles parallel live completion during backfill without duplicates or counter drift', async () => {
    const startedAt = new Date('2026-12-01T10:00:00.000Z');
    const finishedAt = new Date('2026-12-01T10:05:00.000Z');
    const userA = await createUser('par-a', { wins: 1, losses: 0 });
    const userB = await createUser('par-b', { wins: 0, losses: 1 });

    await prisma.game.create({
      data: {
        id: 'par-legacy',
        roomCode: 'RC-par-legacy',
        player1Id: userA.id,
        player2Id: userB.id,
        status: 'FINISHED',
        winnerId: userA.id,
        startedAt,
        finishedAt,
      },
    });

    const liveGame = await prisma.game.create({
      data: {
        id: 'par-live',
        roomCode: 'RC-par-live',
        player1Id: userA.id,
        player2Id: userB.id,
        status: 'IN_PROGRESS',
        startedAt: new Date(Date.now() - 60_000),
        expiresAt: new Date(Date.now() + 600_000),
      },
    });

    const store = createPrismaBackfillStore(prisma);
    const [backfillReport, finishedGame] = await Promise.all([
      runBackfill(store, {
        batchSize: 1,
        maxRetries: 3,
        retryDelayMs: 5,
      }),
      finishGame(liveGame.id, userA.id, makeLiveMatchData()),
    ]);

    expect(backfillReport.status).toBe('COMPLETED');
    expect(finishedGame.status).toBe('FINISHED');
    expect(await prisma.match.count()).toBe(2);
    expect(await prisma.match.count({ where: { source: 'LIVE' } })).toBe(1);
    expect(await prisma.match.count({ where: { source: 'BACKFILL' } })).toBe(1);
    expect(await prisma.matchShipStat.count()).toBe(8);
    expect(await prisma.matchBoardSnapshot.count()).toBe(2);
    expect(await prisma.ratingChange.count()).toBe(2);

    const persistedA = await prisma.user.findUniqueOrThrow({ where: { id: userA.id } });
    const persistedB = await prisma.user.findUniqueOrThrow({ where: { id: userB.id } });
    expect(persistedA.wins).toBe(2);
    expect(persistedB.losses).toBe(2);

    const ratingA = await prisma.ratingState.findUniqueOrThrow({ where: { userId: userA.id } });
    const ratingB = await prisma.ratingState.findUniqueOrThrow({ where: { userId: userB.id } });
    expect(ratingA.rating).toBeGreaterThan(ratingB.rating);
    expect(ratingA.rating + ratingB.rating).toBe(2000);

    const reconciliation = await runBackfillReconciliation(createPrismaReconciliationSource(prisma), { batchSize: 1 });

    expect(reconciliation.ok, JSON.stringify(reconciliation.invariants)).toBe(true);
  });

  it('handles an empty database end-to-end for dry-run, backfill, and reconciliation', async () => {
    const fixedNow = new Date('2026-12-29T12:00:00.000Z');
    const dryRun = await runBackfillDryRun(createGameDryRunSource(), { batchSize: 100, now: fixedNow });

    expect(dryRun).toMatchObject({
      readOnly: true,
      batchSize: 100,
      batchesProcessed: 0,
      totals: { games: 0 },
      classification: { eligible: 0, skipUnfinished: 0, skipIncomplete: 0, conflict: 0 },
      examples: [],
    });

    const store = createPrismaBackfillStore(prisma);
    const report = await runBackfill(store, { batchSize: 100, now: () => fixedNow });

    expect(report).toMatchObject({
      status: 'COMPLETED',
      stopped: false,
      totals: { batches: 0, games: 0, processed: 0, skipped: 0, conflicts: 0 },
    });
    expect(await prisma.backfillCheckpoint.findUniqueOrThrow({ where: { jobName: 'matches-backfill' } })).toMatchObject(
      {
        status: 'COMPLETED',
        cursor: null,
        processed: 0,
        skipped: 0,
        conflicts: 0,
        lastError: null,
      },
    );
    expect(await prisma.match.count()).toBe(0);

    const reconciliation = await runBackfillReconciliation(createPrismaReconciliationSource(prisma), {
      batchSize: 100,
      now: fixedNow,
    });

    expect(reconciliation.ok).toBe(true);
    expect(reconciliation.games).toEqual({ total: 0, eligible: 0, eligibleWithoutMatch: 0 });
  });

  it('processes a large mixed history in batches with concurrent finish and surrender completions', async () => {
    // Keep fixedNow ahead of the real clock: live finishGame/surrenderGame stamp finishedAt with real new Date(),
    // and classifyLegacyGame excludes rows with finishedAt > now.
    const fixedNow = new Date(Date.now() + 5 * 60_000);
    const baseDate = new Date('2026-11-01T00:00:00.000Z');
    const totalGames = 1000;
    const totalUsers = 40;

    await prisma.user.createMany({
      data: Array.from({ length: totalUsers }, (_, index) => ({
        email: `it-large-user-${index}@example.com`,
        passwordHash: 'hash',
        displayName: `it-large-user-${index}`,
        emailVerifiedAt: fixedNow,
      })),
    });

    const users = await prisma.user.findMany({
      where: { email: { startsWith: 'it-large-user-' } },
      orderBy: { email: 'asc' },
    });
    const winsByUser = new Map<string, number>();
    const lossesByUser = new Map<string, number>();
    const gameRows: Prisma.GameCreateManyInput[] = [];

    for (let index = 0; index < totalGames; index += 1) {
      const mod = index % 20;
      const p1 = users[index % totalUsers];
      const p2 = users[(index + 1) % totalUsers];
      const p3 = users[(index + 2) % totalUsers];
      const id = `large-${String(index).padStart(6, '0')}`;
      const startedAt = new Date(baseDate.getTime() + index * 1_000);
      const finishedAt = new Date(startedAt.getTime() + 300_000);
      const winnerId = index % 3 === 0 ? p2.id : p1.id;
      let row: Prisma.GameCreateManyInput;

      if (mod < 11) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: p2.id,
          status: 'FINISHED',
          winnerId,
          startedAt: index % 10 === 0 ? null : startedAt,
          finishedAt,
        };
      } else if (mod < 14) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: p2.id,
          status: 'FORFEITED',
          winnerId,
          startedAt,
          finishedAt,
        };
      } else if (mod === 14) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: null,
          status: 'PENDING',
          winnerId: null,
          startedAt: null,
          finishedAt: null,
        };
      } else if (mod === 15) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: p2.id,
          status: 'IN_PROGRESS',
          winnerId: null,
          startedAt,
          finishedAt: null,
        };
      } else if (mod === 16) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: p2.id,
          status: 'FINISHED',
          winnerId: null,
          startedAt,
          finishedAt,
        };
      } else if (mod === 17) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: null,
          status: 'FORFEITED',
          winnerId: null,
          startedAt,
          finishedAt,
        };
      } else if (mod === 18) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: p2.id,
          status: 'FINISHED',
          winnerId: p3.id,
          startedAt,
          finishedAt,
        };
      } else {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: p2.id,
          status: 'FINISHED',
          winnerId,
          startedAt,
          finishedAt: new Date(startedAt.getTime() - 60_000),
        };
      }

      gameRows.push(row);

      if (mod < 14) {
        const loserId = winnerId === p1.id ? p2.id : p1.id;
        winsByUser.set(winnerId, (winsByUser.get(winnerId) ?? 0) + 1);
        lossesByUser.set(loserId, (lossesByUser.get(loserId) ?? 0) + 1);
      }
    }

    for (let offset = 0; offset < gameRows.length; offset += 500) {
      await prisma.game.createMany({ data: gameRows.slice(offset, offset + 500) });
    }

    await prisma.$transaction(
      users.map((user) =>
        prisma.user.update({
          where: { id: user.id },
          data: {
            wins: winsByUser.get(user.id) ?? 0,
            losses: lossesByUser.get(user.id) ?? 0,
          },
        }),
      ),
    );

    const dryRun = await runBackfillDryRun(createGameDryRunSource(), { batchSize: 250, now: fixedNow });

    expect(dryRun.totals.byStatus).toEqual({
      PENDING: 50,
      IN_PROGRESS: 50,
      FINISHED: 700,
      FORFEITED: 200,
    });
    expect(dryRun.classification).toEqual({
      eligible: 700,
      skipUnfinished: 100,
      skipIncomplete: 100,
      conflict: 100,
    });

    const store = createPrismaBackfillStore(prisma);
    const canary = await runBackfill(store, { batchSize: 50, maxBatches: 1, now: () => fixedNow });

    expect(canary.status).toBe('IDLE');
    expect(canary.stopped).toBe(true);

    const livePairs = Array.from({ length: 20 }, (_, index) => ({
      id: index < 10 ? `000-live-${index}` : `zzz-live-${index}`,
      player1Id: users[index % totalUsers].id,
      player2Id: users[(index + 1) % totalUsers].id,
      action: index < 10 ? 'finish' : 'surrender',
    }));

    await prisma.game.createMany({
      data: livePairs.map((pair, index) => ({
        id: pair.id,
        roomCode: `RC-${pair.id}`,
        player1Id: pair.player1Id,
        player2Id: pair.player2Id,
        status: 'IN_PROGRESS',
        startedAt: new Date(Date.now() - (index + 2) * 60_000),
        expiresAt: new Date(Date.now() + 600_000),
      })),
    });

    const countersBeforeRows = await prisma.user.findMany({ select: { wins: true, losses: true } });
    const winsBefore = countersBeforeRows.reduce((sum, row) => sum + row.wins, 0);
    const lossesBefore = countersBeforeRows.reduce((sum, row) => sum + row.losses, 0);
    const backfillPromise = runBackfill(store, { batchSize: 500, now: () => fixedNow });
    const liveOperations = livePairs.map((pair) =>
      pair.action === 'finish'
        ? finishGame(pair.id, pair.player1Id, makeLiveMatchData())
        : surrenderGame(pair.id, pair.player1Id, makeLiveMatchData()),
    );
    const [backfillReport, finishedGames] = await Promise.all([backfillPromise, Promise.all(liveOperations)]);

    expect(backfillReport.status).toBe('COMPLETED');
    expect(finishedGames).toHaveLength(20);

    for (let index = 0; index < livePairs.length; index += 1) {
      const pair = livePairs[index];
      const saved = finishedGames[index];
      const expectedWinner = pair.action === 'finish' ? pair.player1Id : pair.player2Id;

      expect(saved.status).toBe(pair.action === 'finish' ? 'FINISHED' : 'FORFEITED');
      expect(saved.winnerId).toBe(expectedWinner);
    }

    expect(await prisma.match.count()).toBe(720);
    expect(await prisma.match.count({ where: { source: 'BACKFILL' } })).toBe(700);
    expect(await prisma.match.count({ where: { source: 'LIVE' } })).toBe(20);
    expect(
      await prisma.match.count({ where: { gameId: { in: livePairs.map((pair) => pair.id) }, source: 'LIVE' } }),
    ).toBe(20);
    expect(
      await prisma.matchParticipant.count({
        where: { match: { source: 'BACKFILL' }, hasShots: false, shots: null },
      }),
    ).toBe(1400);

    const countersAfterRows = await prisma.user.findMany({ select: { wins: true, losses: true } });
    const winsAfter = countersAfterRows.reduce((sum, row) => sum + row.wins, 0);
    const lossesAfter = countersAfterRows.reduce((sum, row) => sum + row.losses, 0);
    expect(winsAfter).toBe(winsBefore + 20);
    expect(lossesAfter).toBe(lossesBefore + 20);

    const ratingChanges = await prisma.ratingChange.findMany();
    expect(ratingChanges).toHaveLength(40);
    expect(ratingChanges.reduce((sum, change) => sum + change.delta, 0)).toBe(0);

    const reconciliation = await runBackfillReconciliation(createPrismaReconciliationSource(prisma), {
      batchSize: 500,
      now: fixedNow,
    });

    expect(reconciliation.ok, JSON.stringify(reconciliation.invariants)).toBe(true);
    expect(reconciliation.games).toEqual({ total: 1020, eligible: 720, eligibleWithoutMatch: 0 });
    expect(reconciliation.matches).toMatchObject({ total: 720, live: 20, backfill: 700 });
    expect(reconciliation.usersCounters).toMatchObject({
      winsDelta: 0,
      lossesDelta: 0,
      usersWithWinsMismatch: 0,
      usersWithLossesMismatch: 0,
    });

    const repeated = await runBackfill(store, {
      batchSize: 500,
      restart: true,
      now: () => fixedNow,
    });

    expect(repeated.status).toBe('COMPLETED');
    expect(repeated.totals.processed).toBe(0);
    expect(repeated.totals.reasons.existing_backfill_match).toBe(700);
    expect(await prisma.match.count()).toBe(720);
  });

  it('serves history, detail, rating and extended stats with real SQL filters and privacy', async () => {
    const { u1, u2, u3, u4 } = await seedStage3CoreDataset();

    const history = await getMatchHistory(u1, { page: 1, limit: 10 });
    expect(history.items.map((item) => item.id)).toEqual([
      's3-match-4-live',
      's3-match-2-b',
      's3-match-2-a',
      's3-match-1',
    ]);
    expect(history.pagination).toEqual({ page: 1, limit: 10, total: 4, totalPages: 1 });

    const losses = await getMatchHistory(u1, { page: 1, limit: 10, result: 'loss' });
    expect(losses.items.map((item) => item.id)).toEqual(['s3-match-2-a', 's3-match-1']);

    const vsBob = await getMatchHistory(u1, { page: 1, limit: 10, opponent: 'bOb' });
    expect(vsBob.items.map((item) => item.id)).toEqual(['s3-match-4-live', 's3-match-2-b', 's3-match-1']);

    const halfOpen = await getMatchHistory(u1, {
      page: 1,
      limit: 10,
      from: '2026-11-06T10:00:00.000Z',
      to: '2026-11-10T12:00:00.000Z',
    });
    expect(halfOpen.items.map((item) => item.id)).toEqual(['s3-match-2-b', 's3-match-2-a']);

    const page2 = await getMatchHistory(u1, { page: 2, limit: 2 });
    expect(page2.items.map((item) => item.id)).toEqual(['s3-match-2-a', 's3-match-1']);
    expect(page2.pagination).toEqual({ page: 2, limit: 2, total: 4, totalPages: 2 });

    const liveDetail = await getMatchDetail(u1, 's3-match-4-live');
    expect(liveDetail.you.userId).toBe(u1);
    expect(liveDetail.opponent.userId).toBe(u2);
    expect(liveDetail.you.shipStats).toEqual({ '1': 1, '2': 2, '3': 3, '4': 4 });
    expect(liveDetail.boards.own?.cells).toHaveLength(100);
    expect(liveDetail.boards.own?.ships).toHaveLength(2);
    expect(liveDetail.boards.opponent?.cells).toHaveLength(4);
    expect(liveDetail.boards.opponent?.cells.every((cell) => cell.state !== 'empty')).toBe(true);
    expect(liveDetail.boards.opponent?.ships).toHaveLength(1);
    expect(liveDetail.boards.opponent?.ships[0]?.id).toBe(1);

    const nonParticipantError = await captureRejection(getMatchDetail(u4, 's3-match-4-live'));
    const missingError = await captureRejection(getMatchDetail(u4, 's3-no-such-match'));
    expect(nonParticipantError).toMatchObject({ statusCode: 404, code: 'NOT_FOUND', message: missingError.message });
    expect(missingError).toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });

    const legacyDetail = await getMatchDetail(u1, 's3-match-1');
    expect(legacyDetail.boards).toEqual({ own: null, opponent: null });
    expect(legacyDetail.you.shipStats).toBeNull();
    expect(legacyDetail.shots).toBeNull();

    const rating = await getRatingLeaderboard(u2, 1, 2);
    expect(rating.items.map((row) => [row.rank, row.userId])).toEqual([
      [1, u3],
      [2, u1],
    ]);
    expect(rating.me).toMatchObject({ ranked: true, rank: 3, rating: 1050, wins: 3, losses: 1, matchesPlayed: 4 });
    expect(rating.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });

    const unranked = await getRatingLeaderboard(u4, 1, 20);
    expect(unranked.me).toEqual({
      ranked: false,
      rank: null,
      rating: null,
      wins: 5,
      losses: 3,
      matchesPlayed: 8,
    });

    const stats = await getExtendedStats(u1);
    expect(stats).toMatchObject({
      matches: 4,
      wins: 2,
      losses: 2,
      winRate: 0.5,
      avgAccuracy: 0.5,
      currentStreak: { result: 'win', length: 2 },
      bestStreak: { result: 'loss', length: 2 },
      matchesByDay: [
        { date: '2026-11-05', count: 1 },
        { date: '2026-11-06', count: 2 },
        { date: '2026-11-10', count: 1 },
      ],
      shipsSunk: { '1': 1, '2': 2, '3': 3, '4': 4 },
      previousPeriod: null,
    });

    const legacyOnlyStats = await getExtendedStats(u3);
    expect(legacyOnlyStats.matches).toBe(1);
    expect(legacyOnlyStats.avgAccuracy).toBeNull();
    expect(legacyOnlyStats.shipsSunk).toBeNull();
  });

  it('treats opponent filter as exact literal match escaping %, _ and backslash', async () => {
    const u1 = 's3-spec-me';
    const opponents = [
      { id: 's3-spec-pct', displayName: 'Pro%', matchId: 's3-spec-m-pct' },
      { id: 's3-spec-under', displayName: 'A_B', matchId: 's3-spec-m-under' },
      { id: 's3-spec-backslash', displayName: 'C:\\Temp\\', matchId: 's3-spec-m-backslash' },
      { id: 's3-spec-plain', displayName: 'Bob', matchId: 's3-spec-m-plain' },
    ];

    await prisma.user.createMany({
      data: [u1, ...opponents.map((item) => item.id)].map((id, index) => ({
        id,
        email: `s3-spec-${index}@example.com`,
        passwordHash: 'hash',
        displayName: index === 0 ? 'SpecMe' : opponents[index - 1]!.displayName,
        emailVerifiedAt: new Date('2026-11-01T00:00:00.000Z'),
      })),
    });

    for (const [index, opponent] of opponents.entries()) {
      await seedStage3Match({
        id: opponent.matchId,
        source: 'BACKFILL',
        status: 'FINISHED',
        p1: u1,
        p2: opponent.id,
        winner: u1,
        startedAt: new Date('2026-11-05T09:55:00.000Z'),
        finishedAt: new Date(Date.UTC(2026, 10, 5, 10, index)),
        withLiveData: false,
      });
    }

    const cases: Array<[string, string[]]> = [
      ['pro%', ['s3-spec-m-pct']],
      ['Pro%', ['s3-spec-m-pct']],
      ['%', []],
      ['_', []],
      ['100%', []],
      ['a_b', ['s3-spec-m-under']],
      ['a%b', []],
      ['c:\\temp\\', ['s3-spec-m-backslash']],
      ['C:\\TEMP\\', ['s3-spec-m-backslash']],
      ['bob', ['s3-spec-m-plain']],
    ];

    for (const [opponentFilter, expectedIds] of cases) {
      const page = await getMatchHistory(u1, { page: 1, limit: 20, opponent: opponentFilter });
      expect(page.items.map((item) => item.id)).toEqual(expectedIds);
      expect(page.pagination.total).toBe(expectedIds.length);
    }
  });

  it('executes constant SQL queries without N+1 and uses indexes without sort on larger volume', async () => {
    const { u1, u2 } = await seedStage3CoreDataset();

    const bulkGames: Prisma.GameCreateManyInput[] = [];
    const bulkMatches: Prisma.MatchCreateManyInput[] = [];
    const bulkParticipants: Prisma.MatchParticipantCreateManyInput[] = [];
    const baseMs = Date.parse('2026-10-01T00:00:00.000Z');
    const extraGames = 3000;

    for (let index = 0; index < extraGames; index += 1) {
      const id = `bulk-${String(index).padStart(6, '0')}`;
      const finishedAt = new Date(baseMs + index * 60_000);
      const startedAt = new Date(finishedAt.getTime() - 300_000);
      const winnerId = index % 2 === 0 ? u1 : u2;

      bulkGames.push({
        id,
        roomCode: `RC-${id}`,
        player1Id: u1,
        player2Id: u2,
        status: 'FINISHED',
        winnerId,
        startedAt,
        finishedAt,
      });
      bulkMatches.push({
        id,
        gameId: id,
        mode: 'ONLINE',
        status: 'FINISHED',
        source: 'BACKFILL',
        startedAt,
        finishedAt,
        durationSec: 300,
        dataVersion: 1,
      });
      bulkParticipants.push(
        {
          matchId: id,
          userId: u1,
          side: 'PLAYER1',
          result: winnerId === u1 ? 'WIN' : 'LOSS',
          finishedAt,
          ratingEligible: false,
          hasShots: false,
          hasShipStats: false,
          hasBoards: false,
          hasRating: false,
        },
        {
          matchId: id,
          userId: u2,
          side: 'PLAYER2',
          result: winnerId === u2 ? 'WIN' : 'LOSS',
          finishedAt,
          ratingEligible: false,
          hasShots: false,
          hasShipStats: false,
          hasBoards: false,
          hasRating: false,
        },
      );
    }

    for (let offset = 0; offset < extraGames; offset += 1500) {
      await prisma.game.createMany({ data: bulkGames.slice(offset, offset + 1500) });
      await prisma.match.createMany({ data: bulkMatches.slice(offset, offset + 1500) });
    }

    for (let offset = 0; offset < bulkParticipants.length; offset += 1500) {
      await prisma.matchParticipant.createMany({ data: bulkParticipants.slice(offset, offset + 1500) });
    }

    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
      throw new Error('DATABASE_URL is required for query count and EXPLAIN tests');
    }

    const adapter = new PrismaPg({ connectionString: databaseUrl });
    const measureClient = new PrismaClient({
      adapter,
      log: [{ emit: 'event', level: 'query' }],
    });
    let events: Array<{ query: string; params: string }> = [];
    const clientWithEvents = measureClient as unknown as {
      $on: (event: 'query', cb: (event: { query: string; params: string }) => void) => void;
    };
    clientWithEvents.$on('query', (event) => {
      if (event.query.trim().toUpperCase().startsWith('SELECT')) {
        events.push({ query: event.query, params: event.params });
      }
    });

    const pgPool = new Pool({ connectionString: databaseUrl, max: 1 });

    const runWithCapturedQueries = async <T>(fn: (c: PrismaClient) => Promise<T>) => {
      events = [];
      const result = await fn(measureClient as unknown as PrismaClient);
      return { result, queries: [...events] };
    };

    try {
      const smallPage = await runWithCapturedQueries((c) => getMatchHistory(u1, { page: 1, limit: 5 }, c));
      const largePage = await runWithCapturedQueries((c) => getMatchHistory(u1, { page: 1, limit: 100 }, c));

      expect(smallPage.result.items).toHaveLength(5);
      expect(largePage.result.items).toHaveLength(100);
      expect(largePage.queries.length).toBe(smallPage.queries.length);
      expect(largePage.queries.length).toBeLessThanOrEqual(8);

      const detailA = await runWithCapturedQueries((c) => getMatchDetail(u1, 's3-match-4-live', c));
      const detailB = await runWithCapturedQueries((c) => getMatchDetail(u1, 'bulk-000010', c));
      expect(detailA.queries.length).toBe(detailB.queries.length);
      expect(detailA.queries.length).toBeLessThanOrEqual(8);

      const ratingSmall = await runWithCapturedQueries((c) => getRatingLeaderboard(u1, 1, 1, c));
      const ratingLarge = await runWithCapturedQueries((c) => getRatingLeaderboard(u1, 1, 3, c));
      expect(ratingSmall.result.items).toHaveLength(1);
      expect(ratingLarge.result.items).toHaveLength(3);
      expect(ratingLarge.queries.length).toBe(ratingSmall.queries.length);
      expect(ratingLarge.queries.length).toBeLessThanOrEqual(6);

      const statsRun = await runWithCapturedQueries((c) => getExtendedStats(u1, c));
      expect(statsRun.result.matches).toBe(3004);
      expect(statsRun.queries.length).toBeLessThanOrEqual(6);

      const historyPageQuery = largePage.queries.find(
        (q) =>
          q.query.toLowerCase().includes('match_participants') &&
          q.query.toLowerCase().includes('order by') &&
          q.query.toLowerCase().includes('limit'),
      );
      const ratingPageQuery = ratingLarge.queries.find(
        (q) =>
          q.query.toLowerCase().includes('rating_states') &&
          q.query.toLowerCase().includes('order by') &&
          q.query.toLowerCase().includes('limit'),
      );

      expect(historyPageQuery, 'history pagination SQL captured').toBeDefined();
      expect(ratingPageQuery, 'rating pagination SQL captured').toBeDefined();

      const explainClient = await pgPool.connect();
      try {
        await explainClient.query('BEGIN READ ONLY');
        await explainClient.query('SET LOCAL enable_seqscan = off');
        await explainClient.query('SET LOCAL enable_bitmapscan = off');

        const historyExplain = await explainClient.query(
          `EXPLAIN (ANALYZE, FORMAT JSON) ${historyPageQuery!.query}`,
          parsePrismaEventParams(historyPageQuery!.params),
        );
        const historyPlan = historyExplain.rows[0]['QUERY PLAN'];
        expect(planContainsSeqScan(historyPlan, 'match_participants')).toBe(false);
        expect(JSON.stringify(historyPlan)).toContain('match_participants_user_id_finished_at_match_id_idx');

        const ratingExplain = await explainClient.query(
          `EXPLAIN (ANALYZE, FORMAT JSON) ${ratingPageQuery!.query}`,
          parsePrismaEventParams(ratingPageQuery!.params),
        );
        const ratingPlan = ratingExplain.rows[0]['QUERY PLAN'];
        expect(planContainsSeqScan(ratingPlan, 'rating_states')).toBe(false);
        expect(JSON.stringify(ratingPlan)).toContain('rating_states_leaderboard_order_idx');
        expect(JSON.stringify(ratingPlan)).not.toContain('"Node Type":"Sort"');

        const indexRows = await explainClient.query(
          `SELECT indexname FROM pg_indexes WHERE tablename = 'rating_states'`,
        );
        expect(indexRows.rows.map((row) => row.indexname)).toContain('rating_states_leaderboard_order_idx');

        await explainClient.query('ROLLBACK');
      } catch (error) {
        await explainClient.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        explainClient.release();
      }
    } finally {
      await pgPool.end();
      await measureClient.$disconnect();
    }
  }, 60_000);

  it('enforces friend SQL constraints, partial unique index and cascade on user delete', async () => {
    const u1 = await createUser('fr-sql-1');
    const u2 = await createUser('fr-sql-2');
    const u3 = await createUser('fr-sql-3');
    const low = u1.id < u2.id ? u1.id : u2.id;
    const high = u1.id < u2.id ? u2.id : u1.id;

    const selfRequestError = await captureRejection(
      prisma.friendRequest.create({ data: { senderId: u1.id, receiverId: u1.id } }),
    );
    expect(selfRequestError).toBeInstanceOf(Error);

    await prisma.friendRequest.create({ data: { senderId: u1.id, receiverId: u2.id, status: 'PENDING' } });

    for (const pair of [
      { senderId: u2.id, receiverId: u1.id },
      { senderId: u1.id, receiverId: u2.id },
    ]) {
      const duplicatePending = await captureRejection(
        prisma.friendRequest.create({ data: { ...pair, status: 'PENDING' } }),
      );
      expect(duplicatePending).toMatchObject({ code: 'P2002' });
    }

    await prisma.friendRequest.updateMany({
      where: { senderId: u1.id, receiverId: u2.id, status: 'PENDING' },
      data: { status: 'DECLINED', respondedAt: new Date() },
    });
    // Partial unique applies only to PENDING: after decline a new PENDING can be inserted.
    await prisma.friendRequest.create({ data: { senderId: u1.id, receiverId: u2.id, status: 'PENDING' } });
    expect(await prisma.friendRequest.count({ where: { senderId: u1.id, receiverId: u2.id } })).toBe(2);

    const wrongOrderError = await captureRejection(
      prisma.friendship.create({ data: { userLowId: high, userHighId: low } }),
    );
    expect(wrongOrderError).toBeInstanceOf(Error);

    await prisma.friendship.create({ data: { userLowId: low, userHighId: high } });
    const duplicateFriendship = await captureRejection(
      prisma.friendship.create({ data: { userLowId: low, userHighId: high } }),
    );
    expect(duplicateFriendship).toMatchObject({ code: 'P2002' });

    await sendFriendRequest(u3.id, u1.displayName);
    const u1u3Pair = u3.id < u1.id ? { userLowId: u3.id, userHighId: u1.id } : { userLowId: u1.id, userHighId: u3.id };
    await prisma.friendship.create({ data: u1u3Pair });

    const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname FROM pg_indexes WHERE tablename IN ('friend_requests', 'friendships')
    `;
    const indexNames = indexes.map((row) => row.indexname);
    for (const expected of [
      'friend_requests_one_pending_pair_idx',
      'friend_requests_receiver_id_status_idx',
      'friend_requests_sender_id_status_idx',
      'friendships_user_low_id_user_high_id_key',
      'friendships_user_high_id_user_low_id_idx',
    ]) {
      expect(indexNames).toContain(expected);
    }

    // Cascade: deleting u3 removes u3 friendships and requests, leaving u1/u2 records intact.
    await prisma.user.delete({ where: { id: u3.id } });
    expect(await prisma.friendship.count({ where: u1u3Pair })).toBe(0);
    expect(await prisma.friendRequest.count({ where: { senderId: u3.id } })).toBe(0);
    expect(await prisma.friendship.count({ where: { userLowId: low, userHighId: high } })).toBe(1);
    expect(await prisma.friendRequest.count({ where: { senderId: u1.id, receiverId: u2.id } })).toBe(2);
  });

  it('runs friendship lifecycle, idempotent replays and privacy without touching match history', async () => {
    const uA = await createUser('fr-life-a');
    const uB = await createUser('fr-life-b');
    const uC = await createUser('fr-life-c');

    expect(await getFriendsOverview(uA.id)).toEqual({ friends: [], incoming: [], outgoing: [] });

    const sent = await sendFriendRequest(uA.id, uB.displayName.toUpperCase());
    expect(sent.created).toBe(true);
    expect(sent.request.status).toBe('PENDING');
    expect(sent.request.sender.userId).toBe(uA.id);
    expect(sent.request.receiver.userId).toBe(uB.id);
    expect(sent.request.respondedAt).toBeNull();

    const replaySend = await sendFriendRequest(uA.id, uB.displayName);
    expect(replaySend.created).toBe(false);
    expect(replaySend.request.id).toBe(sent.request.id);
    expect(await prisma.friendRequest.count()).toBe(1);

    const aOut = await getFriendsOverview(uA.id);
    const bIn = await getFriendsOverview(uB.id);
    expect(aOut.outgoing).toHaveLength(1);
    expect(aOut.incoming).toHaveLength(0);
    expect(bIn.incoming).toHaveLength(1);
    expect(bIn.incoming[0]?.sender).toEqual({ userId: uA.id, displayName: uA.displayName });

    await expect(acceptFriendRequest(uC.id, sent.request.id)).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
    await expect(acceptFriendRequest(uA.id, sent.request.id)).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
    await expect(declineFriendRequest(uA.id, sent.request.id)).rejects.toMatchObject({ statusCode: 404 });

    const accepted = await acceptFriendRequest(uB.id, sent.request.id);
    expect(accepted.friendship.userId).toBe(uA.id);
    expect(accepted.friendship.displayName).toBe(uA.displayName);

    const storedAfterFirstAccept = await prisma.friendRequest.findUniqueOrThrow({ where: { id: sent.request.id } });
    const acceptedAgain = await acceptFriendRequest(uB.id, sent.request.id);
    const storedAfterRepeatAccept = await prisma.friendRequest.findUniqueOrThrow({ where: { id: sent.request.id } });

    expect(acceptedAgain.friendship).toEqual(accepted.friendship);
    expect(storedAfterRepeatAccept.respondedAt?.getTime()).toBe(storedAfterFirstAccept.respondedAt?.getTime());
    expect(await prisma.friendship.count()).toBe(1);

    const aView = await getFriendsOverview(uA.id);
    const bView = await getFriendsOverview(uB.id);
    expect(aView).toEqual({
      friends: [{ userId: uB.id, displayName: uB.displayName, online: false }],
      incoming: [],
      outgoing: [],
    });
    expect(bView.friends).toEqual([{ userId: uA.id, displayName: uA.displayName, online: false }]);
    expect(JSON.stringify(aView)).not.toContain('email');
    expect(JSON.stringify(aView)).not.toContain('presenceMode');
    expect(JSON.stringify(aView)).not.toContain('@example.com');

    await expect(sendFriendRequest(uA.id, uB.displayName)).rejects.toMatchObject({
      statusCode: 409,
      code: 'ALREADY_FRIENDS',
    });

    // Presence online via real PresenceService grace window + persisted INVISIBLE in PostgreSQL.
    const presence = new PresenceService({ gracePeriodMs: 60 });
    try {
      presence.connect(uB.id, 'sock-life-1', 'AUTO');
      const isPresent = (id: string) => presence.isPresent(id);
      const onModeChanged = (_uid: string, mode: 'AUTO' | 'INVISIBLE') => presence.setMode(uB.id, mode);

      const onlineBeforeInvisible = await getFriendsOverview(uA.id, undefined, isPresent);
      expect(onlineBeforeInvisible.friends[0]?.online).toBe(true);

      const modeInvisible = await setPresenceMode(uB.id, 'INVISIBLE', undefined, onModeChanged);
      expect(modeInvisible.mode).toBe('INVISIBLE');
      expect((await getFriendsOverview(uA.id, undefined, isPresent)).friends[0]?.online).toBe(false);
      expect(presence.activeSocketCount(uB.id)).toBe(1);

      await setPresenceMode(uB.id, 'AUTO', undefined, onModeChanged);
      expect((await getFriendsOverview(uA.id, undefined, isPresent)).friends[0]?.online).toBe(true);

      presence.disconnect(uB.id, 'sock-life-1');
      expect(presence.activeSocketCount(uB.id)).toBe(0);
      expect((await getFriendsOverview(uA.id, undefined, isPresent)).friends[0]?.online).toBe(true);

      await new Promise((resolve) => setTimeout(resolve, 90));
      expect((await getFriendsOverview(uA.id, undefined, isPresent)).friends[0]?.online).toBe(false);
    } finally {
      presence.stop();
    }

    // Create a match between friends to prove removeFriend leaves match history intact.
    await seedStage3Match({
      id: 's4-friend-match-1',
      source: 'LIVE',
      status: 'FINISHED',
      p1: uA.id,
      p2: uB.id,
      winner: uA.id,
      startedAt: new Date('2026-12-10T10:00:00.000Z'),
      finishedAt: new Date('2026-12-10T10:05:00.000Z'),
      withLiveData: true,
    });
    const [matchesBefore, gamesBefore, participantsBefore] = await Promise.all([
      prisma.match.count(),
      prisma.game.count(),
      prisma.matchParticipant.count(),
    ]);

    await removeFriend(uA.id, uB.id);
    await removeFriend(uA.id, uB.id); // idempotent repeat
    expect((await getFriendsOverview(uA.id)).friends).toEqual([]);
    expect((await getFriendsOverview(uB.id)).friends).toEqual([]);

    expect(await prisma.match.count()).toBe(matchesBefore);
    expect(await prisma.game.count()).toBe(gamesBefore);
    expect(await prisma.matchParticipant.count()).toBe(participantsBefore);

    // Replaying an old ACCEPTED request after friendship deletion must not resurrect friendship.
    await expect(acceptFriendRequest(uB.id, sent.request.id)).rejects.toMatchObject({
      statusCode: 409,
      code: 'FRIEND_REQUEST_PROCESSED',
    });
    expect(await prisma.friendship.count()).toBe(0);

    // After removeFriend a brand-new request can be sent and declined idempotently.
    const fresh = await sendFriendRequest(uA.id, uB.displayName);
    expect(fresh.created).toBe(true);
    expect(fresh.request.id).not.toBe(sent.request.id);

    const declined = await declineFriendRequest(uB.id, fresh.request.id);
    expect(declined.request.status).toBe('DECLINED');
    const declinedAgain = await declineFriendRequest(uB.id, fresh.request.id);
    expect(declinedAgain.request.respondedAt).toBe(declined.request.respondedAt);

    await expect(acceptFriendRequest(uB.id, fresh.request.id)).rejects.toMatchObject({
      statusCode: 409,
      code: 'FRIEND_REQUEST_PROCESSED',
    });

    // Declined does not block future requests in reverse direction either.
    const reverse = await sendFriendRequest(uB.id, uA.displayName);
    expect(reverse.created).toBe(true);
    expect(reverse.request.status).toBe('PENDING');
  });

  it('handles concurrent cross requests, parallel accepts and accept/decline races without deadlocks', async () => {
    // 12 pairs sending cross requests simultaneously: no errors, exactly 1 friendship, 0 PENDING left.
    for (let pairIndex = 0; pairIndex < 12; pairIndex += 1) {
      const a = await createUser(`fr-cross-${pairIndex}-a`);
      const b = await createUser(`fr-cross-${pairIndex}-b`);

      const results = await Promise.all([
        sendFriendRequest(a.id, b.displayName),
        sendFriendRequest(b.id, a.displayName),
      ]);

      expect(results.some((r) => r.autoAccepted)).toBe(true);
      const pairFilter = {
        OR: [
          { senderId: a.id, receiverId: b.id },
          { senderId: b.id, receiverId: a.id },
        ],
      };
      expect(await prisma.friendRequest.count({ where: { ...pairFilter, status: 'PENDING' } })).toBe(0);
      expect(await prisma.friendRequest.count({ where: { ...pairFilter, status: 'ACCEPTED' } })).toBe(1);

      const pair = a.id < b.id ? { userLowId: a.id, userHighId: b.id } : { userLowId: b.id, userHighId: a.id };
      expect(await prisma.friendship.count({ where: pair })).toBe(1);

      const viewA = await getFriendsOverview(a.id);
      const viewB = await getFriendsOverview(b.id);
      expect(viewA.friends.map((f) => f.userId)).toEqual([b.id]);
      expect(viewB.friends.map((f) => f.userId)).toEqual([a.id]);
    }

    // Parallel accepts of the same request by receiver tabs all succeed and create one friendship.
    const sender = await createUser('fr-race-sender');
    const receiver = await createUser('fr-race-receiver');
    const req = await sendFriendRequest(sender.id, receiver.displayName);
    const parallelAccepted = await Promise.all([
      acceptFriendRequest(receiver.id, req.request.id),
      acceptFriendRequest(receiver.id, req.request.id),
      acceptFriendRequest(receiver.id, req.request.id),
    ]);
    const ids = new Set(parallelAccepted.map((item) => item.friendship.id));
    expect(ids.size).toBe(1);
    expect(await prisma.friendship.count()).toBe(13);
    await removeFriend(sender.id, receiver.id);

    // Simultaneous duplicate submits of the exact same A -> B request return one row id.
    const dupSender = await createUser('fr-dup-sender');
    const dupTarget = await createUser('fr-dup-target');
    const duplicateSends = await Promise.all([
      sendFriendRequest(dupSender.id, dupTarget.displayName),
      sendFriendRequest(dupSender.id, dupTarget.displayName),
      sendFriendRequest(dupSender.id, dupTarget.displayName),
    ]);
    expect(new Set(duplicateSends.map((r) => r.request.id)).size).toBe(1);
    expect(duplicateSends.filter((r) => r.created)).toHaveLength(1);
    expect(await prisma.friendRequest.count({ where: { senderId: dupSender.id, receiverId: dupTarget.id } })).toBe(1);
    expect(await prisma.friendRequest.count({ where: { senderId: dupSender.id, status: 'PENDING' } })).toBe(1);

    // Concurrent accept vs decline on the same request: exactly one wins, no partial state.
    for (let raceIndex = 0; raceIndex < 15; raceIndex += 1) {
      const a = await createUser(`fr-race-${raceIndex}-a`);
      const b = await createUser(`fr-race-${raceIndex}-b`);
      const request = (await sendFriendRequest(a.id, b.displayName)).request;

      const [acceptOutcome, declineOutcome] = await Promise.allSettled([
        acceptFriendRequest(b.id, request.id),
        declineFriendRequest(b.id, request.id),
      ]);

      expect(acceptOutcome.status === 'fulfilled' && declineOutcome.status === 'fulfilled').toBe(false);
      const pair = a.id < b.id ? { userLowId: a.id, userHighId: b.id } : { userLowId: b.id, userHighId: a.id };
      const stored = await prisma.friendRequest.findUniqueOrThrow({ where: { id: request.id } });
      const friendshipCount = await prisma.friendship.count({ where: pair });

      if (acceptOutcome.status === 'fulfilled') {
        expect(acceptOutcome.value.friendship.userId).toBe(a.id);
        expect(stored.status).toBe('ACCEPTED');
        expect(friendshipCount).toBe(1);
        expect(declineOutcome.status).toBe('rejected');
        if (declineOutcome.status === 'rejected') {
          expect(declineOutcome.reason).toMatchObject({ statusCode: 409, code: 'FRIEND_REQUEST_PROCESSED' });
        }

        const replayAfterWin = await acceptFriendRequest(b.id, request.id);
        expect(replayAfterWin.friendship.id).toBe(acceptOutcome.value.friendship.id);
        await removeFriend(a.id, b.id);
      } else {
        expect(declineOutcome.status).toBe('fulfilled');
        expect(stored.status).toBe('DECLINED');
        expect(friendshipCount).toBe(0);
        if (acceptOutcome.status === 'rejected') {
          expect(acceptOutcome.reason).toMatchObject({ statusCode: 409, code: 'FRIEND_REQUEST_PROCESSED' });
        }

        const storedBeforeReplay = stored.respondedAt?.getTime();
        await declineFriendRequest(b.id, request.id);
        const afterReplay = await prisma.friendRequest.findUniqueOrThrow({ where: { id: request.id } });
        expect(afterReplay.respondedAt?.getTime()).toBe(storedBeforeReplay);
      }
    }
  }, 60_000);

  it('executes constant SQL query count for getFriendsOverview without N+1 on larger friend lists', async () => {
    const me = await createUser('fr-nplus-me');
    const makeOthers = async (count: number, prefix: string) =>
      Promise.all(Array.from({ length: count }, (_, i) => createUser(`${prefix}-${String(i).padStart(3, '0')}`)));

    const firstBatch = await makeOthers(5, 'fr-nplus-a');
    for (const other of firstBatch) {
      const sent = await sendFriendRequest(me.id, other.displayName);
      await acceptFriendRequest(other.id, sent.request.id);
    }

    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) throw new Error('DATABASE_URL is required for query count test');

    const measureClient = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl }),
      log: [{ emit: 'event', level: 'query' }],
    });
    let selectCount = 0;
    const clientWithEvents = measureClient as unknown as {
      $on: (event: 'query', cb: (event: { query: string }) => void) => void;
    };
    clientWithEvents.$on('query', (event) => {
      if (event.query.trim().toUpperCase().startsWith('SELECT')) selectCount += 1;
    });

    try {
      selectCount = 0;
      const small = await getFriendsOverview(me.id, measureClient as unknown as PrismaClient, () => false);
      const smallSelects = selectCount;

      const bigBatch = await makeOthers(50, 'fr-nplus-b');
      for (const other of bigBatch) {
        // Create PENDING incoming and outgoing requests directly to test scaling.
        await prisma.friendRequest.create({
          data: { senderId: other.id, receiverId: me.id, status: 'PENDING' },
        });
      }
      const reverseTargets = await makeOthers(30, 'fr-nplus-c');
      for (const target of reverseTargets) {
        await prisma.friendRequest.create({
          data: { senderId: me.id, receiverId: target.id, status: 'PENDING' },
        });
      }

      selectCount = 0;
      const large = await getFriendsOverview(me.id, measureClient as unknown as PrismaClient, () => false);
      const largeSelects = selectCount;

      expect(small.friends).toHaveLength(5);
      expect(large.friends).toHaveLength(5);
      expect(large.incoming.length).toBeGreaterThanOrEqual(50);
      expect(large.outgoing).toHaveLength(30);
      expect(largeSelects).toBe(smallSelects);
      expect(largeSelects).toBeLessThanOrEqual(6);
    } finally {
      await measureClient.$disconnect();
    }
  });

  it('links battle invites to initiator, invitee and PENDING room with TTL cap, SQL constraints, indexes and cascades', async () => {
    const uA = await createUser('inv-sql-a');
    const uB = await createUser('inv-sql-b');
    const uC = await createUser('inv-sql-c');
    for (const friendId of [uB.id, uC.id]) {
      const pair =
        uA.id < friendId ? { userLowId: uA.id, userHighId: friendId } : { userLowId: friendId, userHighId: uA.id };
      await prisma.friendship.create({ data: pair });
    }

    const presence = new PresenceService({ gracePeriodMs: 5_000 });
    for (const uid of [uB.id, uC.id]) {
      presence.connect(uid, `sock-sql-${uid}`, 'AUTO');
    }
    const service = new InviteService({
      client: prisma,
      presenceService: presence,
      ttlMs: 60_000,
      emitToUser: () => {},
    });

    try {
      const room1ExpiresAt = new Date(Date.now() + 20_000);
      const room1 = await prisma.game.create({
        data: { roomCode: 'INVSQ001', player1Id: uA.id, status: 'PENDING', expiresAt: room1ExpiresAt },
      });
      const room2 = await prisma.game.create({
        data: {
          roomCode: 'INVSQ002',
          player1Id: uA.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() + 15 * 60_000),
        },
      });
      const roomB = await prisma.game.create({
        data: {
          roomCode: 'INVSQ003',
          player1Id: uB.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() + 15 * 60_000),
        },
      });

      // Linked to initiator, invitee and PENDING room; expiresAt capped by shorter room TTL.
      const sAB = await service.sendInvite(uA.id, room1.roomCode, uB.id);
      expect(sAB.created).toBe(true);
      expect(sAB.invite.roomCode).toBe(room1.roomCode);
      expect(sAB.invite.initiator).toEqual({ userId: uA.id, displayName: uA.displayName });
      expect(sAB.invite.invitee).toEqual({ userId: uB.id, displayName: uB.displayName });
      expect(sAB.invite.expiresAt).toBe(room1ExpiresAt.toISOString());

      const rowAB = await prisma.battleInvite.findUniqueOrThrow({ where: { id: sAB.invite.id } });
      expect(rowAB).toMatchObject({
        initiatorId: uA.id,
        inviteeId: uB.id,
        gameId: room1.id,
        status: 'PENDING',
        respondedAt: null,
        version: 0,
      });

      // Default 60s TTL applies when room TTL is longer.
      const beforeSendMs = Date.now();
      const sAC = await service.sendInvite(uA.id, room2.roomCode, uC.id);
      const afterSendMs = Date.now();
      const sACExpiresMs = Date.parse(sAC.invite.expiresAt);
      expect(sACExpiresMs).toBeGreaterThanOrEqual(beforeSendMs + 60_000);
      expect(sACExpiresMs).toBeLessThanOrEqual(afterSendMs + 60_000);
      expect((await prisma.battleInvite.findUniqueOrThrow({ where: { id: sAC.invite.id } })).gameId).toBe(room2.id);

      // Only PENDING, non-expired, non-full rooms owned by initiator are accepted.
      const roomInProgress = await prisma.game.create({
        data: { roomCode: 'INVSQ004', player1Id: uA.id, status: 'IN_PROGRESS', startedAt: new Date() },
      });
      const roomFull = await prisma.game.create({
        data: {
          roomCode: 'INVSQ005',
          player1Id: uA.id,
          player2Id: uC.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() + 60_000),
        },
      });
      const roomExpired = await prisma.game.create({
        data: { roomCode: 'INVSQ006', player1Id: uA.id, status: 'PENDING', expiresAt: new Date(Date.now() - 1_000) },
      });
      for (const code of [roomInProgress.roomCode, roomFull.roomCode, roomExpired.roomCode]) {
        await expect(service.sendInvite(uA.id, code, uB.id)).rejects.toMatchObject({
          statusCode: 409,
          code: ERROR_CODES.INVITE_ROOM_UNAVAILABLE,
        });
      }

      // Partial unique index: one PENDING per ordered pair even across different gameIds; reverse direction is separate.
      const duplicatePending = await captureRejection(
        prisma.battleInvite.create({
          data: {
            initiatorId: uA.id,
            inviteeId: uB.id,
            gameId: roomB.id,
            status: 'PENDING',
            expiresAt: new Date(Date.now() + 30_000),
          },
        }),
      );
      expect(duplicatePending).toMatchObject({ code: 'P2002' });

      const reverseBA = await prisma.battleInvite.create({
        data: {
          initiatorId: uB.id,
          inviteeId: uA.id,
          gameId: roomB.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() + 30_000),
        },
      });
      expect(reverseBA.id).not.toBe(sAB.invite.id);

      // CHECK constraint forbids self-invite at SQL level.
      const selfInvite = await captureRejection(
        prisma.battleInvite.create({
          data: {
            initiatorId: uA.id,
            inviteeId: uA.id,
            gameId: room1.id,
            status: 'PENDING',
            expiresAt: new Date(Date.now() + 30_000),
          },
        }),
      );
      expect(selfInvite).toBeInstanceOf(Error);

      // After terminal status a new PENDING for the same ordered pair is allowed.
      await prisma.battleInvite.update({
        where: { id: sAB.invite.id },
        data: { status: 'DECLINED', respondedAt: new Date(), version: { increment: 1 } },
      });
      const secondAB = await prisma.battleInvite.create({
        data: {
          initiatorId: uA.id,
          inviteeId: uB.id,
          gameId: room1.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() + 30_000),
        },
      });
      expect(
        await prisma.battleInvite.count({ where: { initiatorId: uA.id, inviteeId: uB.id, status: 'PENDING' } }),
      ).toBe(1);

      // Active-invite, TTL and relation indexes exist with expected partial unique predicate.
      const indexes = await prisma.$queryRaw<Array<{ indexname: string; indexdef: string }>>`
        SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'battle_invites'
      `;
      const indexDefs = new Map(indexes.map((row) => [row.indexname, row.indexdef]));
      for (const expected of [
        'battle_invites_invitee_id_status_idx',
        'battle_invites_initiator_id_status_idx',
        'battle_invites_expires_at_idx',
        'battle_invites_game_id_status_idx',
        'battle_invites_one_pending_pair_idx',
      ]) {
        expect(indexDefs.has(expected)).toBe(true);
      }
      const partialDef = indexDefs.get('battle_invites_one_pending_pair_idx') ?? '';
      expect(partialDef).toContain('WHERE');
      expect(partialDef).toContain('PENDING');

      // FK ON DELETE CASCADE: deleting Game removes only its invites; deleting User removes sent and received invites.
      await prisma.game.delete({ where: { id: room2.id } });
      expect(await prisma.battleInvite.findUnique({ where: { id: sAC.invite.id } })).toBeNull();
      expect(await prisma.battleInvite.count({ where: { gameId: room1.id } })).toBe(2);

      await prisma.user.delete({ where: { id: uB.id } });
      expect(await prisma.battleInvite.findUnique({ where: { id: sAB.invite.id } })).toBeNull();
      expect(await prisma.battleInvite.findUnique({ where: { id: secondAB.id } })).toBeNull();
      expect(await prisma.battleInvite.findUnique({ where: { id: reverseBA.id } })).toBeNull();
      expect(await prisma.user.findUnique({ where: { id: uA.id } })).not.toBeNull();
      expect(await prisma.user.findUnique({ where: { id: uC.id } })).not.toBeNull();
    } finally {
      service.stop();
      presence.stop();
    }
  });

  it('prevents two different players from joining the same room concurrently via invites or room:join', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 10_000, BATTLE_INVITE_TTL_MS: 30_000 });

    const uH = await createUser('race-host');
    const uB = await createUser('race-b');
    const uC = await createUser('race-c');
    const uH2 = await createUser('race-host2');
    const uD = await createUser('race-d');
    const uE = await createUser('race-e');
    for (const uid of [uB.id, uC.id]) {
      const pair = uH.id < uid ? { userLowId: uH.id, userHighId: uid } : { userLowId: uid, userHighId: uH.id };
      await prisma.friendship.create({ data: pair });
    }

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const client = await openAuthedSocket(port, uid);
      clients.push(client);
      return client;
    };

    try {
      const hostClient = await open(uH.id);
      const bClient = await open(uB.id);
      const cClient = await open(uC.id);

      const room = unwrapSocketOk(await emitSocketAck<RoomView>(hostClient, ROOM_EVENTS.CREATE, {}));
      const invB = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(hostClient, INVITE_EVENTS.SEND, {
          roomCode: room.roomCode,
          inviteeId: uB.id,
        }),
      ).invite;
      const invC = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(hostClient, INVITE_EVENTS.SEND, {
          roomCode: room.roomCode,
          inviteeId: uC.id,
        }),
      ).invite;

      // Two different invitees accept two different invites into the SAME room at the same time.
      const [resB, resC] = await Promise.all([
        emitSocketAck<RoomView>(bClient, INVITE_EVENTS.ACCEPT, { inviteId: invB.id }),
        emitSocketAck<RoomView>(cClient, INVITE_EVENTS.ACCEPT, { inviteId: invC.id }),
      ]);
      const successes = [
        { res: resB, uid: uB.id, inviteId: invB.id },
        { res: resC, uid: uC.id, inviteId: invC.id },
      ].filter((x) => x.res.success);
      const failures = [resB, resC].filter((r) => !r.success);
      expect(successes).toHaveLength(1);
      expect(failures).toHaveLength(1);
      expect(failures[0]).toMatchObject({ success: false, code: ERROR_CODES.CONFLICT, message: 'Room is full' });

      const winnerUid = successes[0]!.uid;
      const winnerInviteId = successes[0]!.inviteId;
      const loserInviteId = winnerInviteId === invB.id ? invC.id : invB.id;
      const loserClient = winnerUid === uB.id ? cClient : bClient;

      const gameInDb = await prisma.game.findUniqueOrThrow({ where: { roomCode: room.roomCode } });
      expect(gameInDb.player2Id).toBe(winnerUid);
      expect((await readInviteStatus(winnerInviteId))?.status).toBe('ACCEPTED');
      expect((await readInviteStatus(loserInviteId))?.status).toBe('PENDING');

      // Loser retry after room is full -> CANCELLED with INVITE_ROOM_UNAVAILABLE.
      expectSocketError(
        await emitSocketAck(loserClient, INVITE_EVENTS.ACCEPT, { inviteId: loserInviteId }),
        ERROR_CODES.INVITE_ROOM_UNAVAILABLE,
      );
      expect((await readInviteStatus(loserInviteId))?.status).toBe('CANCELLED');

      // Same race via plain room:join by code (fresh users without active games) -> also exactly one winner.
      const host2Client = await open(uH2.id);
      const dClient = await open(uD.id);
      const eClient = await open(uE.id);
      const room2 = unwrapSocketOk(await emitSocketAck<RoomView>(host2Client, ROOM_EVENTS.CREATE, {}));
      const [joinD, joinE] = await Promise.all([
        emitSocketAck<RoomView>(dClient, ROOM_EVENTS.JOIN, { roomCode: room2.roomCode }),
        emitSocketAck<RoomView>(eClient, ROOM_EVENTS.JOIN, { roomCode: room2.roomCode }),
      ]);
      const joinSuccesses = [joinD, joinE].filter((r) => r.success);
      const joinFailures = [joinD, joinE].filter((r) => !r.success);
      expect(joinSuccesses).toHaveLength(1);
      expect(joinFailures).toHaveLength(1);
      expect(joinFailures[0]).toMatchObject({ success: false, code: ERROR_CODES.CONFLICT, message: 'Room is full' });

      const room2InDb = await prisma.game.findUniqueOrThrow({ where: { roomCode: room2.roomCode } });
      const expectedJoinWinner = joinD.success ? uD.id : uE.id;
      expect(room2InDb.player2Id).toBe(expectedJoinWinner);
      expect(await prisma.game.count({ where: { roomCode: room2.roomCode, player2Id: expectedJoinWinner } })).toBe(1);
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('resolves in-flight accept races on unfriend, room close before join and cascade delete without stale ACCEPTED or stuck players', async () => {
    const uA = await createUser('inflight-a');
    const uB = await createUser('inflight-b');
    const pairAB = uA.id < uB.id ? { userLowId: uA.id, userHighId: uB.id } : { userLowId: uB.id, userHighId: uA.id };
    await prisma.friendship.create({ data: pairAB });

    const presence = new PresenceService({ gracePeriodMs: 5_000 });
    presence.connect(uB.id, 'b-online-sock', 'AUTO');

    const emitted: Array<{ userId: string; inviteId: string; status: string }> = [];
    const inviteService = new InviteService({
      client: prisma,
      presenceService: presence,
      ttlMs: 60_000,
      emitToUser: (userId, event, payload) => {
        if (event === INVITE_EVENTS.UPDATED) {
          const view = (payload as { invite: BattleInviteView }).invite;
          emitted.push({ userId, inviteId: view.id, status: view.status });
        }
      },
    });
    const roomService = new RoomService();
    roomService.setBeforePendingRoomCloseListener((roomCode) => inviteService.cancelPendingForRoom(roomCode));

    try {
      // 1. Unfriend commits inside enterRoom AFTER joinGame already added invitee -> CAS loses to CANCELLED -> join rolled back.
      const room1 = await roomService.createRoom(uA.id, 'host-sock-1');
      const s1 = await inviteService.sendInvite(uA.id, room1.roomCode, uB.id);
      const bSocket1 = 'b-join-sock-1';

      await expect(
        inviteService.acceptInvite(
          uB.id,
          s1.invite.id,
          async (roomCode) => {
            const view = await roomService.joinRoom(roomCode, uB.id, bSocket1);
            await removeFriend(uA.id, uB.id, prisma, {
              onCommitted: (res) => inviteService.notifyCancelledInvites(res.cancelledInvites),
            });
            return view;
          },
          async (roomCode) => {
            await roomService.leaveRoom(roomCode, uB.id, bSocket1);
          },
        ),
      ).rejects.toMatchObject({ statusCode: 409, code: ERROR_CODES.INVITE_NOT_PENDING });

      expect(emitted.filter((e) => e.inviteId === s1.invite.id && e.status === 'CANCELLED').length).toBeGreaterThan(0);
      expect(emitted.some((e) => e.inviteId === s1.invite.id && e.status === 'ACCEPTED')).toBe(false);
      const room1After = await prisma.game.findUniqueOrThrow({ where: { roomCode: room1.roomCode } });
      expect(room1After.player2Id).toBeNull(); // player2 removed by rollback leaveRoom
      expect((await readInviteStatus(s1.invite.id))?.status).toBe('CANCELLED');

      // Crucial proof that invitee is NOT stuck in an invisible active game: can create own room immediately.
      const bOwnRoom = await roomService.createRoom(uB.id, 'b-own-host-sock');
      expect(bOwnRoom.status).toBe('PENDING');
      await roomService.leaveRoom(bOwnRoom.roomCode, uB.id, 'b-own-host-sock');
      await roomService.leaveRoom(room1.roomCode, uA.id, 'host-sock-1');

      // 2. Host closes room inside enterRoom BEFORE join -> 404 and CANCELLED push/snapshot, no ACCEPTED.
      await prisma.friendship.create({ data: pairAB });
      const room2 = await roomService.createRoom(uA.id, 'host-sock-2');
      const s2 = await inviteService.sendInvite(uA.id, room2.roomCode, uB.id);

      await expect(
        inviteService.acceptInvite(uB.id, s2.invite.id, async (roomCode) => {
          await roomService.leaveRoom(roomCode, uA.id, 'host-sock-2');
          return roomService.joinRoom(roomCode, uB.id, 'b-join-sock-2');
        }),
      ).rejects.toMatchObject({ statusCode: 404 });

      expect(await prisma.game.findUnique({ where: { roomCode: room2.roomCode } })).toBeNull();
      expect(await prisma.battleInvite.findUnique({ where: { id: s2.invite.id } })).toBeNull();
      expect(emitted.filter((e) => e.inviteId === s2.invite.id && e.status === 'CANCELLED').length).toBeGreaterThan(0);
      expect(emitted.some((e) => e.inviteId === s2.invite.id && e.status === 'ACCEPTED')).toBe(false);

      // 3. Game row deleted (cascading BattleInvite) after join inside enterRoom -> fresh === null fallback CANCELLED + INVITE_ROOM_UNAVAILABLE.
      const room3 = await roomService.createRoom(uA.id, 'host-sock-3');
      const s3 = await inviteService.sendInvite(uA.id, room3.roomCode, uB.id);

      await expect(
        inviteService.acceptInvite(
          uB.id,
          s3.invite.id,
          async (roomCode) => {
            const view = await roomService.joinRoom(roomCode, uB.id, 'b-join-sock-3');
            await prisma.game.delete({ where: { roomCode: room3.roomCode } });
            return view;
          },
          async (roomCode) => {
            try {
              await roomService.leaveRoom(roomCode, uB.id, 'b-join-sock-3');
            } finally {
              roomService.disconnectSocket('b-join-sock-3');
            }
          },
        ),
      ).rejects.toMatchObject({ statusCode: 409, code: ERROR_CODES.INVITE_ROOM_UNAVAILABLE });

      expect(await prisma.battleInvite.findUnique({ where: { id: s3.invite.id } })).toBeNull();
      expect(emitted.filter((e) => e.inviteId === s3.invite.id && e.status === 'CANCELLED').length).toBeGreaterThan(0);
      expect(emitted.some((e) => e.inviteId === s3.invite.id && e.status === 'ACCEPTED')).toBe(false);
    } finally {
      inviteService.stop();
      presence.stop();
      roomService.stopCleanup();
    }
  }, 60_000);

  it('lets invitee accept while initiator socket is disconnected and initiator reconnects into normal lobby readiness', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 30_000 });

    const uA = await createUser('disc-host');
    const uB = await createUser('disc-guest');
    const pair = uA.id < uB.id ? { userLowId: uA.id, userHighId: uB.id } : { userLowId: uB.id, userHighId: uA.id };
    await prisma.friendship.create({ data: pair });

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const client = await openAuthedSocket(port, uid);
      clients.push(client);
      return client;
    };

    try {
      const clientA = await open(uA.id);
      const clientB = await open(uB.id);

      const room = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      const sent = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: room.roomCode,
          inviteeId: uB.id,
        }),
      ).invite;

      // Initiator disconnects BEFORE invitee accepts: invite is NOT cancelled (Stage 0 TTL rule).
      clientA.disconnect();
      await sleepMs(120);

      const accepted = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB, INVITE_EVENTS.ACCEPT, { inviteId: sent.id }),
      );
      expect(accepted.roomCode).toBe(room.roomCode);
      expect(accepted.players.map((p) => p.id).toSorted()).toEqual([uA.id, uB.id].toSorted());
      const initiatorView = accepted.players.find((p) => p.id === uA.id)!;
      expect(initiatorView.connected).toBe(false);
      expect((await readInviteStatus(sent.id))?.status).toBe('ACCEPTED');

      // Initiator reconnects with a fresh socket via existing room:reconnect flow and both can set ready.
      const clientA2 = await open(uA.id);
      const reconnected = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientA2, ROOM_EVENTS.RECONNECT, { roomCode: room.roomCode }),
      );
      expect(reconnected.players).toHaveLength(2);
      expect(reconnected.players.find((p) => p.id === uA.id)?.connected).toBe(true);

      unwrapSocketOk(
        await emitSocketAck<RoomView>(clientA2, ROOM_EVENTS.READY, { roomCode: room.roomCode, ready: true }),
      );
      const bothReady = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB, ROOM_EVENTS.READY, { roomCode: room.roomCode, ready: true }),
      );
      expect(bothReady.players.every((p) => p.ready)).toBe(true);
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('enforces pair rate limit and cleanupExpired retention sweep on real PostgreSQL', async () => {
    const uA = await createUser('pairlim-a');
    const uB = await createUser('pairlim-b');
    const uC = await createUser('pairlim-c');
    for (const uid of [uB.id, uC.id]) {
      const pair = uA.id < uid ? { userLowId: uA.id, userHighId: uid } : { userLowId: uid, userHighId: uA.id };
      await prisma.friendship.create({ data: pair });
    }

    const presence = new PresenceService({ gracePeriodMs: 5_000 });
    presence.connect(uB.id, 'sock-pl-b', 'AUTO');
    presence.connect(uC.id, 'sock-pl-c', 'AUTO');
    const service = new InviteService({ client: prisma, presenceService: presence, ttlMs: 60_000 });

    try {
      const game = await prisma.game.create({
        data: {
          roomCode: 'PAIRLIM1',
          player1Id: uA.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() + 15 * 60_000),
        },
      });

      // 5 new invites to uB allowed (idempotent repeat inside first window does not consume pair budget).
      for (let i = 0; i < 5; i += 1) {
        const sent = await service.sendInvite(uA.id, game.roomCode, uB.id);
        expect(sent.created).toBe(true);
        if (i === 0) {
          const repeat = await service.sendInvite(uA.id, game.roomCode, uB.id);
          expect(repeat.created).toBe(false);
        }
        await service.declineInvite(uB.id, sent.invite.id);
      }

      await expect(service.sendInvite(uA.id, game.roomCode, uB.id)).rejects.toMatchObject({
        statusCode: 429,
        code: ERROR_CODES.RATE_LIMITED,
      });
      expect(
        await prisma.battleInvite.count({ where: { initiatorId: uA.id, inviteeId: uB.id, status: 'PENDING' } }),
      ).toBe(0);

      // Different pair (uA -> uC) is still allowed.
      const toC = await service.sendInvite(uA.id, game.roomCode, uC.id);
      expect(toC.created).toBe(true);
      await service.cancelInvite(uA.id, toC.invite.id);

      // Seed rows directly without service timers to test sweep: overdue PENDING and old vs recent terminal rows.
      const now = Date.now();
      const overdueP = await prisma.battleInvite.create({
        data: {
          initiatorId: uA.id,
          inviteeId: uC.id,
          gameId: game.id,
          status: 'PENDING',
          expiresAt: new Date(now - 5_000),
        },
      });
      const oldTerm = await prisma.battleInvite.create({
        data: {
          initiatorId: uB.id,
          inviteeId: uA.id,
          gameId: game.id,
          status: 'DECLINED',
          respondedAt: new Date(now - 60 * 60_000),
          expiresAt: new Date(now - 60 * 60_000 + 30_000),
          version: 1,
        },
      });
      const recentTerm = await prisma.battleInvite.create({
        data: {
          initiatorId: uC.id,
          inviteeId: uA.id,
          gameId: game.id,
          status: 'DECLINED',
          respondedAt: new Date(now - 1_000),
          expiresAt: new Date(now + 59_000),
          version: 1,
        },
      });

      const cleaned = await service.cleanupExpired();
      expect(cleaned.expiredCount).toBeGreaterThanOrEqual(1);
      expect(cleaned.deletedCount).toBeGreaterThanOrEqual(1);

      const overdueRow = await prisma.battleInvite.findUniqueOrThrow({ where: { id: overdueP.id } });
      expect(overdueRow.status).toBe('EXPIRED');
      expect(overdueRow.version).toBe(1);
      expect(overdueRow.respondedAt).not.toBeNull();
      expect(await prisma.battleInvite.findUnique({ where: { id: oldTerm.id } })).toBeNull();
      expect(await prisma.battleInvite.findUnique({ where: { id: recentTerm.id } })).not.toBeNull();

      // Repeat sweep is idempotent and finds nothing left to expire/delete in this set.
      const second = await service.cleanupExpired();
      expect(second).toEqual({ expiredCount: 0, deletedCount: 0 });
    } finally {
      service.stop();
      presence.stop();
    }
  });

  it('runs invite flow over real sockets and PostgreSQL: send, privacy, foreign user, decline, accept join flow and replay', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 10_000, BATTLE_INVITE_TTL_MS: 30_000 });

    const uA = await createUser('inv1-a');
    const uB = await createUser('inv1-b');
    const uC = await createUser('inv1-c');
    const pair = uA.id < uB.id ? { userLowId: uA.id, userHighId: uB.id } : { userLowId: uB.id, userHighId: uA.id };
    await prisma.friendship.create({ data: pair });

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const client = await openAuthedSocket(port, uid);
      clients.push(client);
      return client;
    };

    try {
      const clientA = await open(uA.id);
      const clientB = await open(uB.id);
      const clientC = await open(uC.id);

      const newB: unknown[] = [];
      const updatedB: unknown[] = [];
      const updatedA: unknown[] = [];
      const allC: unknown[] = [];
      const roomStateB: RoomView[] = [];

      clientB.on(INVITE_EVENTS.NEW, (p) => newB.push(p));
      clientB.on(INVITE_EVENTS.UPDATED, (p) => updatedB.push(p));
      clientA.on(INVITE_EVENTS.UPDATED, (p) => updatedA.push(p));
      clientC.on(INVITE_EVENTS.NEW, (p) => allC.push(p));
      clientC.on(INVITE_EVENTS.UPDATED, (p) => allC.push(p));
      clientB.on(ROOM_EVENTS.STATE, (v: RoomView) => roomStateB.push(v));

      // Nonexistent room -> NOT_FOUND.
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, { roomCode: 'ABCDEFGH', inviteeId: uB.id }),
        ERROR_CODES.NOT_FOUND,
      );

      // Host creates a real PENDING room through existing room:create flow.
      const roomView = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      expect(roomView.status).toBe('PENDING');
      const roomCode = roomView.roomCode;

      // Validation and permission guards.
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, { roomCode: 'bad', inviteeId: uB.id }),
        ERROR_CODES.VALIDATION_ERROR,
      );
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, { roomCode, inviteeId: uC.id }),
        ERROR_CODES.NOT_FRIENDS,
      );
      expectSocketError(
        await emitSocketAck(clientB, INVITE_EVENTS.SEND, { roomCode, inviteeId: uC.id }),
        ERROR_CODES.FORBIDDEN,
      );
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, { roomCode, inviteeId: uA.id }),
        ERROR_CODES.FRIEND_SELF_REQUEST,
      );
      expect(await prisma.battleInvite.count()).toBe(0);

      // Send to friend -> 201-like success with invite, invite:new push to invitee only.
      const sent = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, { roomCode, inviteeId: uB.id }),
      );
      expect(sent.invite.status).toBe('PENDING');
      expect(sent.invite.version).toBe(0);
      expect(sent.invite.respondedAt).toBeNull();
      battleInviteEventPayloadSchema.parse({ invite: sent.invite });

      await vi.waitFor(() => expect(newB).toHaveLength(1));
      expect(battleInviteEventPayloadSchema.parse(newB[0])).toEqual({ invite: sent.invite });
      expect(updatedA).toHaveLength(0);
      expect(allC).toHaveLength(0);

      // Repeat send is idempotent (same id, no duplicate invite:new).
      const repeatSent = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, { roomCode, inviteeId: uB.id }),
      );
      expect(repeatSent.invite.id).toBe(sent.invite.id);
      await sleepMs(60);
      expect(newB).toHaveLength(1);
      expect(await prisma.battleInvite.count()).toBe(1);

      // Foreign user cannot accept, cancel or decline; receives identical 404 message and invite stays untouched.
      const errByForeign = [
        expectSocketError(
          await emitSocketAck(clientC, INVITE_EVENTS.ACCEPT, { inviteId: sent.invite.id }),
          ERROR_CODES.NOT_FOUND,
        ),
        expectSocketError(
          await emitSocketAck(clientC, INVITE_EVENTS.CANCEL, { inviteId: sent.invite.id }),
          ERROR_CODES.NOT_FOUND,
        ),
        expectSocketError(
          await emitSocketAck(clientC, INVITE_EVENTS.DECLINE, { inviteId: sent.invite.id }),
          ERROR_CODES.NOT_FOUND,
        ),
      ];
      expect(new Set(errByForeign.map((e) => e.message)).size).toBe(1);
      const afterForeign = await readInviteStatus(sent.invite.id);
      expect(afterForeign?.status).toBe('PENDING');
      expect(afterForeign?.version).toBe(0);
      expect(allC).toHaveLength(0);

      // Decline by invitee + idempotent replay without push spam + incompatible transitions rejected.
      const declined = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientB, INVITE_EVENTS.DECLINE, { inviteId: sent.invite.id }),
      );
      expect(declined.invite.status).toBe('DECLINED');
      expect(declined.invite.version).toBe(1);
      await vi.waitFor(() => {
        expect(updatedA).toHaveLength(1);
        expect(updatedB).toHaveLength(1);
      });
      expect(battleInviteEventPayloadSchema.parse(updatedA[0]).invite.status).toBe('DECLINED');
      expect(battleInviteEventPayloadSchema.parse(updatedB[0]).invite.status).toBe('DECLINED');

      const declineAgain = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientB, INVITE_EVENTS.DECLINE, { inviteId: sent.invite.id }),
      );
      expect(declineAgain.invite.version).toBe(1);
      expect(declineAgain.invite.respondedAt).toBe(declined.invite.respondedAt);
      await sleepMs(60);
      expect(updatedA).toHaveLength(1);
      expect(updatedB).toHaveLength(1);

      expectSocketError(
        await emitSocketAck(clientB, INVITE_EVENTS.ACCEPT, { inviteId: sent.invite.id }),
        ERROR_CODES.INVITE_NOT_PENDING,
      );
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.CANCEL, { inviteId: sent.invite.id }),
        ERROR_CODES.INVITE_NOT_PENDING,
      );
      const gameBeforeAccept = await prisma.game.findUnique({ where: { roomCode } });
      expect(gameBeforeAccept?.player2Id).toBeNull();

      // New invite after decline -> new row id, then accept via existing join flow.
      const sent2 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, { roomCode, inviteeId: uB.id }),
      );
      expect(sent2.invite.id).not.toBe(sent.invite.id);
      await vi.waitFor(() => expect(newB).toHaveLength(2));

      const acceptedView = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB, INVITE_EVENTS.ACCEPT, { inviteId: sent2.invite.id }),
      );
      expect(acceptedView.roomCode).toBe(roomCode);
      expect(acceptedView.status).toBe('PENDING');
      expect(acceptedView.players.map((p) => p.id).toSorted()).toEqual([uA.id, uB.id].toSorted());

      const gameAfterAccept = await prisma.game.findUnique({ where: { roomCode } });
      expect(gameAfterAccept?.player2Id).toBe(uB.id);
      const storedAccepted = await readInviteStatus(sent2.invite.id);
      expect(storedAccepted?.status).toBe('ACCEPTED');
      expect(storedAccepted?.version).toBe(1);
      expect(storedAccepted?.respondedAt).not.toBeNull();

      await vi.waitFor(() => {
        expect(battleInviteEventPayloadSchema.parse(updatedA.at(-1)).invite.status).toBe('ACCEPTED');
        expect(battleInviteEventPayloadSchema.parse(updatedB.at(-1)).invite.status).toBe('ACCEPTED');
      });

      // Prove socket of invitee actually joined Socket.IO room and receives room:state broadcasts.
      const roomReady = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.READY, { roomCode, ready: true }),
      );
      expect(roomReady.status).toBe('PENDING');
      await vi.waitFor(() => {
        const found = roomStateB.some(
          (v) => v.roomCode === roomCode && v.players.some((p) => p.id === uA.id && p.ready),
        );
        expect(found).toBe(true);
      });

      // Idempotent accept replay on ACCEPTED invite returns RoomView without changing version/respondedAt or pushing.
      const countsBeforeReplay = { a: updatedA.length, b: updatedB.length };
      const replayAccept = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB, INVITE_EVENTS.ACCEPT, { inviteId: sent2.invite.id }),
      );
      expect(replayAccept.roomCode).toBe(roomCode);
      await sleepMs(80);
      const afterReplay = await readInviteStatus(sent2.invite.id);
      expect(afterReplay?.version).toBe(1);
      expect(afterReplay?.respondedAt?.getTime()).toBe(storedAccepted?.respondedAt?.getTime());
      expect(updatedA).toHaveLength(countsBeforeReplay.a);
      expect(updatedB).toHaveLength(countsBeforeReplay.b);
      expect(await prisma.battleInvite.count()).toBe(2);
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('expires battle invites via real TTL timers in PostgreSQL and restores timers on service start() after restart', async () => {
    const uA = await createUser('inv-ttl-a');
    const uB = await createUser('inv-ttl-b');
    const uC = await createUser('inv-ttl-c');
    for (const uid of [uB.id, uC.id]) {
      const pair = uA.id < uid ? { userLowId: uA.id, userHighId: uid } : { userLowId: uid, userHighId: uA.id };
      await prisma.friendship.create({ data: pair });
    }

    const presence = new PresenceService({ gracePeriodMs: 5_000 });
    presence.connect(uB.id, 'sock-b-ttl', 'AUTO');
    presence.connect(uC.id, 'sock-c-ttl', 'AUTO');

    const events: Array<{ userId: string; event: string; payload: unknown }> = [];
    const service1 = new InviteService({
      client: prisma,
      presenceService: presence,
      ttlMs: 250,
      emitToUser: (userId, event, payload) => events.push({ userId, event, payload }),
    });

    try {
      const game = await prisma.game.create({
        data: {
          roomCode: 'TTLROOM1',
          player1Id: uA.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() + 15 * 60_000),
        },
      });

      const sent = await service1.sendInvite(uA.id, game.roomCode, uB.id);
      expect(sent.created).toBe(true);

      await vi.waitFor(
        async () => {
          const row = await readInviteStatus(sent.invite.id);
          if (row?.status !== 'EXPIRED') throw new Error('not expired yet');
        },
        { timeout: 2_500, interval: 25 },
      );
      const expiredRow = await readInviteStatus(sent.invite.id);
      expect(expiredRow?.version).toBe(1);
      expect(expiredRow?.respondedAt).not.toBeNull();
      await vi.waitFor(() => {
        for (const target of [uA.id, uB.id]) {
          expect(
            events.some(
              (e) =>
                e.userId === target &&
                e.event === INVITE_EVENTS.UPDATED &&
                (e.payload as { invite: BattleInviteView }).invite.id === sent.invite.id &&
                (e.payload as { invite: BattleInviteView }).invite.status === 'EXPIRED',
            ),
          ).toBe(true);
        }
      });

      // Simulate rows left PENDING in DB after server restart: one already overdue, one expiring soon.
      const overdue = await prisma.battleInvite.create({
        data: {
          initiatorId: uA.id,
          inviteeId: uC.id,
          gameId: game.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() - 50),
        },
      });
      const future = await prisma.battleInvite.create({
        data: {
          initiatorId: uA.id,
          inviteeId: uB.id,
          gameId: game.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() + 400),
        },
      });

      const events2: Array<{ userId: string; event: string; payload: unknown }> = [];
      const service2 = new InviteService({
        client: prisma,
        presenceService: presence,
        ttlMs: 1_000,
        emitToUser: (userId, event, payload) => events2.push({ userId, event, payload }),
      });

      try {
        await service2.start();

        // Overdue row is transitioned to EXPIRED immediately by start().
        expect((await readInviteStatus(overdue.id))?.status).toBe('EXPIRED');
        await vi.waitFor(() => {
          expect(
            events2.some(
              (e) =>
                (e.payload as { invite: BattleInviteView }).invite.id === overdue.id &&
                (e.payload as { invite: BattleInviteView }).invite.status === 'EXPIRED',
            ),
          ).toBe(true);
        });

        // Future row expires by restored timer after restart (~400ms).
        await vi.waitFor(
          async () => {
            const row = await readInviteStatus(future.id);
            if (row?.status !== 'EXPIRED') throw new Error('future not expired yet');
          },
          { timeout: 2_500, interval: 25 },
        );
        await vi.waitFor(() => {
          expect(
            events2.some(
              (e) =>
                e.userId === uB.id &&
                (e.payload as { invite: BattleInviteView }).invite.id === future.id &&
                (e.payload as { invite: BattleInviteView }).invite.status === 'EXPIRED',
            ),
          ).toBe(true);
        });
      } finally {
        service2.stop();
      }
    } finally {
      service1.stop();
      presence.stop();
    }
  }, 60_000);

  it('cancels invites on invite:cancel, unfriend (both ways via HTTP DELETE) and room close with push updates', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 120, BATTLE_INVITE_TTL_MS: 30_000 });

    const uA = await createUser('inv3-a');
    const uB = await createUser('inv3-b');
    const uX = await createUser('inv3-x-offline');
    for (const uid of [uB.id, uX.id]) {
      const pair = uA.id < uid ? { userLowId: uA.id, userHighId: uid } : { userLowId: uid, userHighId: uA.id };
      await prisma.friendship.create({ data: pair });
    }

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const c = await openAuthedSocket(port, uid);
      clients.push(c);
      return c;
    };

    try {
      const clientA = await open(uA.id);
      const clientB = await open(uB.id);
      // uX deliberately never connects (offline friend).

      const updatedB: BattleInviteView[] = [];
      const updatedA: BattleInviteView[] = [];
      const removedA: Array<{ friendId: string }> = [];
      const removedB: Array<{ friendId: string }> = [];
      const roomClosedA: unknown[] = [];

      clientA.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedA.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientB.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedB.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientA.on(FRIENDS_EVENTS.FRIEND_REMOVED, (p: unknown) =>
        removedA.push(friendsFriendRemovedPayloadSchema.parse(p)),
      );
      clientB.on(FRIENDS_EVENTS.FRIEND_REMOVED, (p: unknown) =>
        removedB.push(friendsFriendRemovedPayloadSchema.parse(p)),
      );
      clientA.on(ROOM_EVENTS.CLOSED, (p) => roomClosedA.push(p));

      // Offline friend -> FRIEND_OFFLINE, no invite row created.
      const offlineRoom = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, { roomCode: offlineRoom.roomCode, inviteeId: uX.id }),
        ERROR_CODES.FRIEND_OFFLINE,
      );
      expect(await prisma.battleInvite.count()).toBe(0);

      // INVISIBLE friend is treated as offline for invites too.
      await prisma.user.update({ where: { id: uB.id }, data: { presenceMode: 'INVISIBLE' } });
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, { roomCode: offlineRoom.roomCode, inviteeId: uB.id }),
        ERROR_CODES.FRIEND_OFFLINE,
      );
      await prisma.user.update({ where: { id: uB.id }, data: { presenceMode: 'AUTO' } });

      // invite:cancel by initiator, idempotent replay, non-initiator gets 404.
      const s1 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: offlineRoom.roomCode,
          inviteeId: uB.id,
        }),
      );
      expectSocketError(
        await emitSocketAck(clientB, INVITE_EVENTS.CANCEL, { inviteId: s1.invite.id }),
        ERROR_CODES.NOT_FOUND,
      );
      const c1 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.CANCEL, { inviteId: s1.invite.id }),
      );
      expect(c1.invite.status).toBe('CANCELLED');
      expect(c1.invite.version).toBe(1);
      await vi.waitFor(() => {
        expect(updatedA.filter((v) => v.id === s1.invite.id)).toHaveLength(1);
        expect(updatedB.filter((v) => v.id === s1.invite.id)).toHaveLength(1);
      });
      const cancelReplay = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.CANCEL, { inviteId: s1.invite.id }),
      );
      expect(cancelReplay.invite.version).toBe(1);
      await sleepMs(60);
      expect(updatedA.filter((v) => v.id === s1.invite.id)).toHaveLength(1);

      // Host closes PENDING room -> active invites cancelled with push even though Game/BattleInvite rows cascade-delete.
      const roomBeforeClose = unwrapSocketOk(
        await emitSocketAck<{ closed: boolean }>(clientA, ROOM_EVENTS.LEAVE, { roomCode: offlineRoom.roomCode }),
      );
      expect(roomBeforeClose.closed).toBe(true);

      const room2View = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      const sRoom = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: room2View.roomCode,
          inviteeId: uB.id,
        }),
      );
      expect(sRoom.invite.status).toBe('PENDING');

      // Second tab of host joins the room and stays inside to observe room:closed after first tab leaves.
      const secondHostClient = await open(uA.id);
      unwrapSocketOk(
        await emitSocketAck<RoomView>(secondHostClient, ROOM_EVENTS.JOIN, { roomCode: room2View.roomCode }),
      );
      const roomClosedSecondTab: unknown[] = [];
      secondHostClient.on(ROOM_EVENTS.CLOSED, (p) => roomClosedSecondTab.push(p));

      const leaveRes = unwrapSocketOk(
        await emitSocketAck<{ closed: boolean; roomCode: string }>(clientA, ROOM_EVENTS.LEAVE, {
          roomCode: room2View.roomCode,
        }),
      );
      expect(leaveRes.closed).toBe(true);
      expect(await prisma.game.findUnique({ where: { roomCode: room2View.roomCode } })).toBeNull();
      await vi.waitFor(() => expect(roomClosedSecondTab.length).toBe(1));
      void roomClosedA;
      await vi.waitFor(() => {
        expect(updatedB.some((v) => v.id === sRoom.invite.id && v.status === 'CANCELLED')).toBe(true);
        expect(updatedA.some((v) => v.id === sRoom.invite.id && v.status === 'CANCELLED')).toBe(true);
      });

      // Unfriend via real HTTP DELETE cancels active PENDING invites in BOTH directions in DB and pushes to both.
      const roomA = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      const roomB = unwrapSocketOk(await emitSocketAck<RoomView>(clientB, ROOM_EVENTS.CREATE, {}));
      const invAB = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: roomA.roomCode,
          inviteeId: uB.id,
        }),
      );
      const invBA = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientB, INVITE_EVENTS.SEND, {
          roomCode: roomB.roomCode,
          inviteeId: uA.id,
        }),
      );
      expect(invAB.invite.status).toBe('PENDING');
      expect(invBA.invite.status).toBe('PENDING');

      const pairFilter = {
        OR: [
          { userLowId: uA.id, userHighId: uB.id },
          { userLowId: uB.id, userHighId: uA.id },
        ],
      };
      expect(await prisma.friendship.count({ where: pairFilter })).toBe(1);

      const delRes = await fetch(`http://127.0.0.1:${port}/api/v1/friends/${uB.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${signSocketToken(uA.id)}` },
      });
      expect(delRes.status).toBe(204);
      expect(delRes.headers.get('cache-control')).toBe('no-store');
      expect(await delRes.text()).toBe('');

      expect(await prisma.friendship.count({ where: pairFilter })).toBe(0);
      expect((await readInviteStatus(invAB.invite.id))?.status).toBe('CANCELLED');
      expect((await readInviteStatus(invBA.invite.id))?.status).toBe('CANCELLED');

      await vi.waitFor(() => {
        expect(removedA).toEqual([{ friendId: uB.id }]);
        expect(removedB).toEqual([{ friendId: uA.id }]);
      });
      await vi.waitFor(() => {
        for (const target of [invAB.invite.id, invBA.invite.id]) {
          expect(updatedA.filter((v) => v.id === target && v.status === 'CANCELLED')).toHaveLength(1);
          expect(updatedB.filter((v) => v.id === target && v.status === 'CANCELLED')).toHaveLength(1);
        }
      });
      expect(JSON.stringify(removedA) + JSON.stringify(removedB)).not.toContain('email');

      // Idempotent repeat DELETE: still 204, no extra friend:removed push.
      const delAgain = await fetch(`http://127.0.0.1:${port}/api/v1/friends/${uB.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${signSocketToken(uA.id)}` },
      });
      expect(delAgain.status).toBe(204);
      await sleepMs(80);
      expect(removedA).toHaveLength(1);
      expect(removedB).toHaveLength(1);
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('enforces active-game limits on accept without touching current game, parallel accepts on two sockets, and push friend requests', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 10_000, BATTLE_INVITE_TTL_MS: 60_000 });

    const hostA1 = await createUser('inv4-h1');
    const guestB = await createUser('inv4-guest');
    for (const uid of [guestB.id]) {
      const pair =
        hostA1.id < uid ? { userLowId: hostA1.id, userHighId: uid } : { userLowId: uid, userHighId: hostA1.id };
      await prisma.friendship.create({ data: pair });
    }

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const c = await openAuthedSocket(port, uid);
      clients.push(c);
      return c;
    };

    try {
      const clientHost = await open(hostA1.id);
      const clientGuest = await open(guestB.id);

      // Guest already has own PENDING room roomB.
      const roomB = unwrapSocketOk(await emitSocketAck<RoomView>(clientGuest, ROOM_EVENTS.CREATE, {}));
      const roomA = unwrapSocketOk(await emitSocketAck<RoomView>(clientHost, ROOM_EVENTS.CREATE, {}));
      const sent = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientHost, INVITE_EVENTS.SEND, {
          roomCode: roomA.roomCode,
          inviteeId: guestB.id,
        }),
      );

      // Accept fails with existing active-game CONFLICT, current game and socket room membership untouched, invite stays PENDING.
      const failAck = await emitSocketAck<RoomView>(clientGuest, INVITE_EVENTS.ACCEPT, { inviteId: sent.invite.id });
      const errInfo = expectSocketError(failAck, ERROR_CODES.CONFLICT);
      expect(errInfo.message).toBe('Player already has an active game');

      const gameBAfterFail = await prisma.game.findUnique({ where: { roomCode: roomB.roomCode } });
      expect(gameBAfterFail).toMatchObject({ status: 'PENDING', player1Id: guestB.id, player2Id: null });
      const gameAAfterFail = await prisma.game.findUnique({ where: { roomCode: roomA.roomCode } });
      expect(gameAAfterFail?.player2Id).toBeNull();
      expect((await readInviteStatus(sent.invite.id))?.status).toBe('PENDING');

      // Guest leaves own room and now accepts the SAME invite successfully.
      const leaveOwn = unwrapSocketOk(
        await emitSocketAck<{ closed: boolean }>(clientGuest, ROOM_EVENTS.LEAVE, { roomCode: roomB.roomCode }),
      );
      expect(leaveOwn.closed).toBe(true);
      const okView = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientGuest, INVITE_EVENTS.ACCEPT, { inviteId: sent.invite.id }),
      );
      expect(okView.roomCode).toBe(roomA.roomCode);
      expect((await readInviteStatus(sent.invite.id))?.status).toBe('ACCEPTED');

      // Parallel accepts on two DIFFERENT invites by two sockets of the same user: exactly one wins, no dual room membership.
      const mHost1 = await createUser('inv4-mh1');
      const mHost2 = await createUser('inv4-mh2');
      const mGuest = await createUser('inv4-mg');
      for (const hId of [mHost1.id, mHost2.id]) {
        const pair =
          hId < mGuest.id ? { userLowId: hId, userHighId: mGuest.id } : { userLowId: mGuest.id, userHighId: hId };
        await prisma.friendship.create({ data: pair });
      }
      const mClientH1 = await open(mHost1.id);
      const mClientH2 = await open(mHost2.id);
      const sockG1 = await open(mGuest.id);
      const sockG2 = await open(mGuest.id);
      const serverPresence = server.app.get('presenceService') as PresenceService;
      await vi.waitFor(() => expect(serverPresence.isPresent(mGuest.id)).toBe(true));

      const mRoom1 = unwrapSocketOk(await emitSocketAck<RoomView>(mClientH1, ROOM_EVENTS.CREATE, {}));
      const mRoom2 = unwrapSocketOk(await emitSocketAck<RoomView>(mClientH2, ROOM_EVENTS.CREATE, {}));
      const invM1 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(mClientH1, INVITE_EVENTS.SEND, {
          roomCode: mRoom1.roomCode,
          inviteeId: mGuest.id,
        }),
      ).invite;
      const invM2 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(mClientH2, INVITE_EVENTS.SEND, {
          roomCode: mRoom2.roomCode,
          inviteeId: mGuest.id,
        }),
      ).invite;
      const [res1, res2] = await Promise.all([
        emitSocketAck<RoomView>(sockG1, INVITE_EVENTS.ACCEPT, { inviteId: invM1.id }),
        emitSocketAck<RoomView>(sockG2, INVITE_EVENTS.ACCEPT, { inviteId: invM2.id }),
      ]);

      const successes = [res1, res2].filter((r) => r.success);
      const failures = [res1, res2].filter((r) => !r.success);
      expect(successes).toHaveLength(1);
      expect(failures).toHaveLength(1);
      expect(failures[0]).toMatchObject({
        success: false,
        code: ERROR_CODES.CONFLICT,
        message: 'Player already has an active game',
      });

      expect(await prisma.game.count({ where: { player2Id: mGuest.id, status: 'PENDING' } })).toBe(1);
      const stM1 = await readInviteStatus(invM1.id);
      const stM2 = await readInviteStatus(invM2.id);
      expect([stM1?.status, stM2?.status].toSorted()).toEqual(['ACCEPTED', 'PENDING']);
      // Guest is in exactly the room of the ACCEPTED invite.
      const acceptedInviteId = stM1?.status === 'ACCEPTED' ? invM1.id : invM2.id;
      const guestGame = await prisma.game.findFirst({ where: { player2Id: mGuest.id, status: 'PENDING' } });
      expect(guestGame).not.toBeNull();
      void acceptedInviteId;
      const acceptedRow = await prisma.battleInvite.findUnique({
        where: { id: stM1?.status === 'ACCEPTED' ? invM1.id : invM2.id },
        select: { gameId: true },
      });
      expect(acceptedRow?.gameId).toBe(guestGame?.id);

      // Friend request realtime push events over HTTP -> sockets (new, updated accept/decline, friend:removed, outsider isolation).
      const senderU = await createUser('rt-req-s');
      const recvU = await createUser('rt-req-r');
      const outsiderU = await createUser('rt-req-out');
      const sSock = await open(senderU.id);
      const rSock = await open(recvU.id);
      const oSock = await open(outsiderU.id);

      const newR: FriendRequestEventPayload[] = [];
      const newS: FriendRequestEventPayload[] = [];
      const updR: FriendRequestEventPayload[] = [];
      const updS: FriendRequestEventPayload[] = [];
      const outAll: unknown[] = [];
      const remS: Array<{ friendId: string }> = [];
      const remR: Array<{ friendId: string }> = [];

      sSock.on(FRIENDS_EVENTS.REQUEST_NEW, (p) => newS.push(friendRequestEventPayloadSchema.parse(p)));
      rSock.on(FRIENDS_EVENTS.REQUEST_NEW, (p) => newR.push(friendRequestEventPayloadSchema.parse(p)));
      sSock.on(FRIENDS_EVENTS.REQUEST_UPDATED, (p) => updS.push(friendRequestEventPayloadSchema.parse(p)));
      rSock.on(FRIENDS_EVENTS.REQUEST_UPDATED, (p) => updR.push(friendRequestEventPayloadSchema.parse(p)));
      sSock.on(FRIENDS_EVENTS.FRIEND_REMOVED, (p) => remS.push(friendsFriendRemovedPayloadSchema.parse(p)));
      rSock.on(FRIENDS_EVENTS.FRIEND_REMOVED, (p) => remR.push(friendsFriendRemovedPayloadSchema.parse(p)));
      oSock.on(FRIENDS_EVENTS.REQUEST_NEW, (p) => outAll.push(p));
      oSock.on(FRIENDS_EVENTS.REQUEST_UPDATED, (p) => outAll.push(p));
      oSock.on(FRIENDS_EVENTS.FRIEND_REMOVED, (p) => outAll.push(p));

      const createReqHttp = async (fromId: string, displayName: string) => {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/friends/requests`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${signSocketToken(fromId)}` },
          body: JSON.stringify({ displayName }),
        });
        return { status: res.status, body: await res.json() };
      };

      const createdHttp = await createReqHttp(senderU.id, recvU.displayName);
      expect(createdHttp.status).toBe(201);
      const reqId = createdHttp.body.data.request.id as string;
      await vi.waitFor(() => expect(newR).toHaveLength(1));
      expect(newR[0]?.request.id).toBe(reqId);
      expect(newS).toHaveLength(0);
      expect(JSON.stringify(newR[0])).not.toContain('email');
      expect(outAll).toHaveLength(0);

      // Repeat POST -> no duplicate request:new push.
      const repeatHttp = await createReqHttp(senderU.id, recvU.displayName);
      expect(repeatHttp.status).toBe(200);
      await sleepMs(60);
      expect(newR).toHaveLength(1);

      // Decline -> both receive request:updated with DECLINED.
      const declineHttp = await fetch(`http://127.0.0.1:${port}/api/v1/friends/requests/${reqId}/decline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${signSocketToken(recvU.id)}` },
      });
      expect(declineHttp.status).toBe(200);
      await vi.waitFor(() => {
        expect(updR).toHaveLength(1);
        expect(updS).toHaveLength(1);
      });
      expect(updR[0]?.request.status).toBe('DECLINED');
      expect(updS[0]?.request.status).toBe('DECLINED');

      // Fresh request + accept -> both receive request:updated ACCEPTED.
      const created2 = await createReqHttp(senderU.id, recvU.displayName);
      const reqId2 = created2.body.data.request.id as string;
      await vi.waitFor(() => expect(newR).toHaveLength(2));
      const acceptHttp = await fetch(`http://127.0.0.1:${port}/api/v1/friends/requests/${reqId2}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${signSocketToken(recvU.id)}` },
      });
      expect(acceptHttp.status).toBe(200);
      await vi.waitFor(() => {
        expect(updR.at(-1)?.request.status).toBe('ACCEPTED');
        expect(updS.at(-1)?.request.status).toBe('ACCEPTED');
      });
      expect(updR.at(-1)?.request.id).toBe(reqId2);

      // Cross auto-accept over HTTP -> request:updated to both without request:new for second sender.
      const wUser = await createUser('rt-cross-w');
      const zUser = await createUser('rt-cross-z');
      const wSock = await open(wUser.id);
      const zSock = await open(zUser.id);
      const wUpd: string[] = [];
      const zUpd: string[] = [];
      wSock.on(FRIENDS_EVENTS.REQUEST_UPDATED, (p: unknown) =>
        wUpd.push(friendRequestEventPayloadSchema.parse(p).request.status),
      );
      zSock.on(FRIENDS_EVENTS.REQUEST_UPDATED, (p: unknown) =>
        zUpd.push(friendRequestEventPayloadSchema.parse(p).request.status),
      );
      const firstW = await createReqHttp(wUser.id, zUser.displayName);
      expect(firstW.status).toBe(201);
      const crossZ = await createReqHttp(zUser.id, wUser.displayName);
      expect(crossZ.status).toBe(200);
      expect(crossZ.body.data.request.status).toBe('ACCEPTED');
      await vi.waitFor(() => {
        expect(wUpd).toContain('ACCEPTED');
        expect(zUpd).toContain('ACCEPTED');
      });

      // DELETE friendship between senderU/recvU -> friend:removed to each with own friendId and 0 outsider events.
      const delHttp = await fetch(`http://127.0.0.1:${port}/api/v1/friends/${recvU.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${signSocketToken(senderU.id)}` },
      });
      expect(delHttp.status).toBe(204);
      await vi.waitFor(() => {
        expect(remS).toEqual([{ friendId: recvU.id }]);
        expect(remR).toEqual([{ friendId: senderU.id }]);
      });
      expect(outAll).toHaveLength(0);
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('runs full two-user journey: live match finish -> history/rating/stats -> friendship/presence/invite -> forfeit match -> unfriend without data loss', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 10_000, BATTLE_INVITE_TTL_MS: 60_000 });

    const userA = await prisma.user.create({
      data: {
        email: 'journey-alice@example.com',
        passwordHash: 'hash',
        displayName: 'Stage5Alice',
        emailVerifiedAt: new Date(),
      },
    });
    const userB = await prisma.user.create({
      data: {
        email: 'journey-bob@example.com',
        passwordHash: 'hash',
        displayName: 'Stage5Bob',
        emailVerifiedAt: new Date(),
      },
    });
    const userC = await prisma.user.create({
      data: {
        email: 'journey-outsider@example.com',
        passwordHash: 'hash',
        displayName: 'Stage5Outsider',
        emailVerifiedAt: new Date(),
      },
    });

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const openTracked = async (uid: string) => {
      const client = await openAuthedSocket(port, uid);
      clients.push(client);
      return client;
    };

    const apiOk = async <T>(
      method: string,
      path: string,
      userId: string,
      body?: unknown,
      expectedStatus = 200,
    ): Promise<T> => {
      const headers: Record<string, string> = { Authorization: `Bearer ${signSocketToken(userId)}` };
      if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }
      const res = await fetch(`http://127.0.0.1:${port}/api/v1${path}`, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      expect(res.headers.get('cache-control')).toContain('no-store');
      expect(res.status).toBe(expectedStatus);
      if (res.status === 204) {
        return undefined as T;
      }
      const json = (await res.json()) as ApiEnvelope<T>;
      expect(json.success).toBe(true);
      return json.data as T;
    };

    const apiRaw = async (method: string, path: string, userId?: string, body?: unknown) => {
      const headers: Record<string, string> = {};
      if (userId !== undefined) {
        headers.Authorization = `Bearer ${signSocketToken(userId)}`;
      }
      if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }
      const res = await fetch(`http://127.0.0.1:${port}/api/v1${path}`, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      const text = await res.text();
      const json = (text.length > 0 ? JSON.parse(text) : null) as ApiEnvelope<unknown> | null;
      return { status: res.status, json, text };
    };

    const expectApiError = async (
      method: string,
      path: string,
      userId: string | undefined,
      expectedStatus: number,
      expectedCode: string,
      body?: unknown,
    ) => {
      const raw = await apiRaw(method, path, userId, body);
      expect(raw.status).toBe(expectedStatus);
      expect(raw.json?.success).toBe(false);
      expect(raw.json?.code).toBe(expectedCode);
      return raw.json ?? { code: '', message: '' };
    };

    const targets = getStage5TargetCoordinates();

    try {
      // ── Шаг 0: пустое стартовое состояние API и отсутствие фиктивного рейтинга/нулевых процентов ──
      const emptyFriendsA = await apiOk<Stage5FriendsOverview>('GET', '/friends', userA.id);
      expect(emptyFriendsA).toEqual({ friends: [], incoming: [], outgoing: [] });

      const emptyHistoryA = await apiOk<Stage5MatchHistory>('GET', '/matches?page=1&limit=10', userA.id);
      expect(emptyHistoryA).toEqual({ items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } });

      const emptyRatingC = await apiOk<Stage5RatingList>('GET', '/rating', userC.id);
      expect(emptyRatingC.items).toEqual([]);
      expect(emptyRatingC.me).toEqual({
        ranked: false,
        rank: null,
        rating: null,
        wins: 0,
        losses: 0,
        matchesPlayed: 0,
      });

      const emptyStatsA = await apiOk<Stage5ExtendedStats>('GET', '/auth/me/stats/extended', userA.id);
      expect(emptyStatsA).toEqual({
        matches: 0,
        wins: 0,
        losses: 0,
        winRate: null,
        avgAccuracy: null,
        currentStreak: null,
        bestStreak: null,
        matchesByDay: [],
        shipsSunk: null,
        previousPeriod: null,
      });

      const unverified = await prisma.user.create({
        data: { email: 'unverified@example.com', passwordHash: 'hash', displayName: 'NotVerified' },
      });
      await expectApiError('GET', '/friends', unverified.id, 403, 'EMAIL_NOT_VERIFIED');
      await expectApiError('GET', '/matches', unverified.id, 403, 'EMAIL_NOT_VERIFIED');
      await expectApiError('GET', '/rating', undefined, 401, 'UNAUTHORIZED');

      // Не-друг C подключается один раз на весь сценарий и слушает все friends/invite push: он не должен получить ничего.
      const clientC = await openTracked(userC.id);
      const outsiderPush: unknown[] = [];
      for (const event of [
        FRIENDS_EVENTS.REQUEST_NEW,
        FRIENDS_EVENTS.REQUEST_UPDATED,
        FRIENDS_EVENTS.FRIEND_REMOVED,
        FRIENDS_EVENTS.PRESENCE_UPDATED,
        INVITE_EVENTS.NEW,
        INVITE_EVENTS.UPDATED,
      ]) {
        clientC.on(event, (payload: unknown) => outsiderPush.push({ event, payload }));
      }

      // ── Шаг 1: первый матч между не-друзьями по room:join, победа A выстрелами (20 попаданий, 2 промаха) ──
      const clientA1 = await openTracked(userA.id);
      const clientB1 = await openTracked(userB.id);
      const gameEventsA1 = trackGameStates(clientA1);
      const gameEventsB1 = trackGameStates(clientB1);

      const room1 = unwrapSocketOk(await emitSocketAck<RoomView>(clientA1, ROOM_EVENTS.CREATE, {}));
      const roomCode1 = room1.roomCode;
      const joined1 = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB1, ROOM_EVENTS.JOIN, { roomCode: roomCode1 }),
      );
      expect(joined1.players.map((p) => p.id)).toEqual(expect.arrayContaining([userA.id, userB.id]));

      unwrapSocketOk(await emitSocketAck<RoomView>(clientA1, ROOM_EVENTS.READY, { roomCode: roomCode1, ready: true }));
      unwrapSocketOk(await emitSocketAck<RoomView>(clientB1, ROOM_EVENTS.READY, { roomCode: roomCode1, ready: true }));
      const started1 = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientA1, ROOM_EVENTS.START, { roomCode: roomCode1 }),
      );
      expect(started1.placement).not.toBeNull();

      unwrapSocketOk(
        await emitSocketAck<RoomView>(
          clientA1,
          ROOM_EVENTS.PLACEMENT,
          toPlacementPayload(roomCode1, makeStage5PreparedPlacement()),
        ),
      );
      const placed1 = unwrapSocketOk(
        await emitSocketAck<RoomView>(
          clientB1,
          ROOM_EVENTS.PLACEMENT,
          toPlacementPayload(roomCode1, makeStage5PreparedPlacement()),
        ),
      );
      expect(placed1.status).toBe('IN_PROGRESS');
      expect(placed1.game?.currentTurnUserId).toBe(userA.id);

      let turnUserId: string | null = placed1.game?.currentTurnUserId ?? null;
      let winnerId1: string | null = null;
      let aMisses1 = 0;
      let bMisses1 = 0;
      const aShipTargetsLeft = [...targets.allShipCells];

      for (let step = 0; step < 80 && winnerId1 === null; step += 1) {
        if (turnUserId === userA.id) {
          let coord: { x: number; y: number };
          if (aMisses1 < 2) {
            coord = targets.safeMissCells[aMisses1]!;
            aMisses1 += 1;
          } else {
            const next = aShipTargetsLeft.shift();
            if (!next) throw new Error('Ran out of ship target cells before victory');
            coord = next;
          }
          const shot = unwrapSocketOk(
            await emitSocketAck<ShotResult>(clientA1, GAME_EVENTS.SHOT, {
              roomCode: roomCode1,
              x: coord.x,
              y: coord.y,
            }),
          );
          turnUserId = shot.view.game.currentTurnUserId;
          winnerId1 = shot.view.game.winnerId;
        } else if (turnUserId === userB.id) {
          const coord = targets.safeMissCells[2 + bMisses1]!;
          bMisses1 += 1;
          const shot = unwrapSocketOk(
            await emitSocketAck<ShotResult>(clientB1, GAME_EVENTS.SHOT, {
              roomCode: roomCode1,
              x: coord.x,
              y: coord.y,
            }),
          );
          turnUserId = shot.view.game.currentTurnUserId;
          winnerId1 = shot.view.game.winnerId;
        } else {
          throw new Error(`Unexpected null turn during unfinished battle: ${turnUserId}`);
        }
      }

      expect(winnerId1).toBe(userA.id);
      expect(aMisses1).toBe(2);
      expect(bMisses1).toBe(2);
      expect(aShipTargetsLeft).toHaveLength(0);
      await vi.waitFor(() => {
        expect(gameEventsA1.some((g) => g.game.status === 'FINISHED' && g.game.winnerId === userA.id)).toBe(true);
        expect(gameEventsB1.some((g) => g.game.status === 'FINISHED' && g.game.winnerId === userA.id)).toBe(true);
      });

      // Проверка live-записи в PostgreSQL после матча 1 (без backfill, стартовый рейтинг 1000 -> 1016 / 984).
      const game1Row = await prisma.game.findUniqueOrThrow({ where: { roomCode: roomCode1 } });
      const matchRowsAfter1 = await prisma.match.findMany({
        include: { participants: { include: { shipStats: true, snapshot: true } }, ratingChanges: true },
      });
      expect(matchRowsAfter1).toHaveLength(1);
      const match1Row = matchRowsAfter1[0]!;
      expect(match1Row.source).toBe('LIVE');
      expect(match1Row.status).toBe('FINISHED');
      expect(match1Row.gameId).toBe(game1Row.id);
      expect(match1Row.id).not.toBe(game1Row.id);

      const part1A = match1Row.participants.find((p) => p.userId === userA.id)!;
      const part1B = match1Row.participants.find((p) => p.userId === userB.id)!;
      expect({ shots: part1A.shots, hits: part1A.hits, misses: part1A.misses, result: part1A.result }).toEqual({
        shots: 22,
        hits: 20,
        misses: 2,
        result: 'WIN',
      });
      expect({ shots: part1B.shots, hits: part1B.hits, misses: part1B.misses, result: part1B.result }).toEqual({
        shots: 2,
        hits: 0,
        misses: 2,
        result: 'LOSS',
      });
      expect({ before: part1A.ratingBefore, after: part1A.ratingAfter, delta: part1A.ratingDelta }).toEqual({
        before: 1000,
        after: 1016,
        delta: 16,
      });
      expect({ before: part1B.ratingBefore, after: part1B.ratingAfter, delta: part1B.ratingDelta }).toEqual({
        before: 1000,
        after: 984,
        delta: -16,
      });
      for (const p of [part1A, part1B]) {
        expect(p.hasShots && p.hasShipStats && p.hasBoards && p.hasRating && p.ratingEligible).toBe(true);
      }
      expect(await prisma.ratingChange.count()).toBe(2);
      expect(await prisma.ratingState.findUniqueOrThrow({ where: { userId: userA.id } })).toMatchObject({
        rating: 1016,
      });
      expect(await prisma.ratingState.findUniqueOrThrow({ where: { userId: userB.id } })).toMatchObject({
        rating: 984,
      });
      expect(await prisma.user.findUniqueOrThrow({ where: { id: userA.id } })).toMatchObject({ wins: 1, losses: 0 });
      expect(await prisma.user.findUniqueOrThrow({ where: { id: userB.id } })).toMatchObject({ wins: 0, losses: 1 });

      // ── Шаг 2: HTTP истории, деталей, рейтинга и статистики после матча 1 (реальный JWT) ──
      const histA1 = await apiOk<Stage5MatchHistory>('GET', '/matches', userA.id);
      expect(histA1.pagination).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
      expect(histA1.items[0]).toMatchObject({
        id: match1Row.id,
        status: 'FINISHED',
        result: 'win',
        opponent: { userId: userB.id, displayName: userB.displayName },
        shots: 22,
        hits: 20,
        misses: 2,
        rating: { before: 1000, after: 1016, delta: 16 },
        dataAvailability: { shots: true, shipStats: true, boards: true, rating: true },
      });
      expect(histA1.items[0]!.accuracy).toBeCloseTo(20 / 22, 12);
      expect(histA1.items[0]!.durationSec).not.toBeNull();
      expectNoPrivateFriendFields(histA1, 'histA1');

      const histB1Loss = await apiOk<Stage5MatchHistory>('GET', '/matches?result=loss', userB.id);
      expect(histB1Loss.items).toHaveLength(1);
      expect(histB1Loss.items[0]).toMatchObject({ result: 'loss', accuracy: 0, shots: 2, hits: 0, misses: 2 });
      const histB1Win = await apiOk<Stage5MatchHistory>('GET', '/matches?result=win', userB.id);
      expect(histB1Win).toEqual({ items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } });
      const histAByOpponent = await apiOk<Stage5MatchHistory>(
        'GET',
        `/matches?opponent=${encodeURIComponent('sTaGe5BoB')}`,
        userA.id,
      );
      expect(histAByOpponent.items.map((i) => i.id)).toEqual([match1Row.id]);
      const histASubstring = await apiOk<Stage5MatchHistory>('GET', '/matches?opponent=Stage5', userA.id);
      expect(histASubstring.items).toEqual([]);
      await expectApiError('GET', '/matches?result=WIN', userA.id, 400, 'VALIDATION_ERROR');
      await expectApiError('GET', '/rating?period=week', userA.id, 400, 'UNSUPPORTED_PERIOD');
      await expectApiError('GET', '/auth/me/stats/extended?period=month', userA.id, 400, 'UNSUPPORTED_PERIOD');

      const detailA1 = await apiOk<Stage5MatchDetail>('GET', `/matches/${match1Row.id}`, userA.id);
      expect(detailA1.you).toMatchObject({
        userId: userA.id,
        result: 'win',
        shots: 22,
        hits: 20,
        misses: 2,
        rating: { before: 1000, after: 1016, delta: 16 },
        shipStats: { '1': 4, '2': 3, '3': 2, '4': 1 },
      });
      expect(detailA1.opponent).toMatchObject({
        userId: userB.id,
        result: 'loss',
        shots: 2,
        hits: 0,
        accuracy: 0,
        shipStats: { '1': 0, '2': 0, '3': 0, '4': 0 },
      });
      expect(detailA1.boards.own?.cells).toHaveLength(100);
      expect(detailA1.boards.own?.ships).toHaveLength(10);
      expect(detailA1.boards.opponent?.ships).toHaveLength(10);
      expect(detailA1.boards.opponent?.ships.every((s) => s.sunk)).toBe(true);
      expect(detailA1.boards.opponent?.cells.every((c) => c.state !== 'empty')).toBe(true);
      expectNoPrivateFriendFields(detailA1, 'detailA1');

      const detailB1 = await apiOk<Stage5MatchDetail>('GET', `/matches/${match1Row.id}`, userB.id);
      expect(detailB1.result).toBe('loss');
      expect(detailB1.you.shipStats).toEqual({ '1': 0, '2': 0, '3': 0, '4': 0 });

      // Посторонний C и несуществующий id получают идентичный 404.
      const foreignDetail = await expectApiError('GET', `/matches/${match1Row.id}`, userC.id, 404, 'NOT_FOUND');
      const missingDetail = await expectApiError('GET', '/matches/does-not-exist-id', userC.id, 404, 'NOT_FOUND');
      expect(foreignDetail.message).toBe('Match not found');
      expect({ status: foreignDetail.status, code: foreignDetail.code, message: foreignDetail.message }).toEqual({
        status: missingDetail.status,
        code: missingDetail.code,
        message: missingDetail.message,
      });

      const board1A = await apiOk<Stage5RatingList>('GET', '/rating', userA.id);
      expect(board1A.items.map((r) => [r.rank, r.userId, r.rating])).toEqual([
        [1, userA.id, 1016],
        [2, userB.id, 984],
      ]);
      expect(board1A.me).toMatchObject({ ranked: true, rank: 1, rating: 1016, wins: 1, losses: 0, matchesPlayed: 1 });
      const ratingC1 = await apiOk<Stage5RatingList>('GET', '/rating', userC.id);
      expect(ratingC1.me).toMatchObject({ ranked: false, rank: null, rating: null, wins: 0, losses: 0 });

      const statsA1 = await apiOk<Stage5ExtendedStats>('GET', '/auth/me/stats/extended', userA.id);
      expect(statsA1.matches).toBe(1);
      expect(statsA1.wins).toBe(1);
      expect(statsA1.winRate).toBe(1);
      expect(statsA1.avgAccuracy).toBeCloseTo(20 / 22, 12);
      expect(statsA1.currentStreak).toEqual({ result: 'win', length: 1 });
      expect(statsA1.bestStreak).toEqual({ result: 'win', length: 1 });
      expect(statsA1.shipsSunk).toEqual({ '1': 4, '2': 3, '3': 2, '4': 1 });
      expect(statsA1.matchesByDay).toEqual([{ date: match1Row.finishedAt.toISOString().slice(0, 10), count: 1 }]);
      expect(statsA1.previousPeriod).toBeNull();

      const statsB1 = await apiOk<Stage5ExtendedStats>('GET', '/auth/me/stats/extended', userB.id);
      expect(statsB1).toMatchObject({
        matches: 1,
        wins: 0,
        losses: 1,
        winRate: 0,
        avgAccuracy: 0,
        currentStreak: { result: 'loss', length: 1 },
        bestStreak: { result: 'loss', length: 1 },
        shipsSunk: { '1': 0, '2': 0, '3': 0, '4': 0 },
      });

      // ── Шаг 3: переход в профиль — старые игровые сокеты закрываются, новые сокеты подключаются (grace/reconnect) ──
      for (const c of [clientA1, clientB1]) {
        c.removeAllListeners();
        c.disconnect();
      }

      const clientA2 = await openTracked(userA.id);
      const clientB2 = await openTracked(userB.id);
      trackGameStates(clientA2);
      const gameEventsB2 = trackGameStates(clientB2);
      const roomStatesB2: RoomView[] = [];
      clientB2.on(ROOM_EVENTS.STATE, (view: RoomView) => roomStatesB2.push(view));

      const presenceA: unknown[] = [];
      const presenceB: unknown[] = [];
      clientA2.on(FRIENDS_EVENTS.PRESENCE_UPDATED, (p: unknown) => presenceA.push(p));
      clientB2.on(FRIENDS_EVENTS.PRESENCE_UPDATED, (p: unknown) => presenceB.push(p));

      // ── Шаг 4: заявка в друзья (по displayName в другом регистре), повторы, права и push ──
      const reqCreated = await apiOk<{ request: Stage5FriendRequest }>(
        'POST',
        '/friends/requests',
        userA.id,
        { displayName: '  sTaGe5BoB  ' },
        201,
      );
      const friendRequestId = reqCreated.request.id;
      expect(reqCreated.request).toMatchObject({
        status: 'PENDING',
        sender: { userId: userA.id, displayName: userA.displayName },
        receiver: { userId: userB.id, displayName: userB.displayName },
        respondedAt: null,
      });
      friendRequestEventPayloadSchema.parse({ request: reqCreated.request });
      expectNoPrivateFriendFields(reqCreated.request, 'request');

      const reqRepeat = await apiOk<{ request: Stage5FriendRequest }>(
        'POST',
        '/friends/requests',
        userA.id,
        { displayName: userB.displayName },
        200,
      );
      expect(reqRepeat.request.id).toBe(friendRequestId);
      await expectApiError('POST', '/friends/requests', userA.id, 409, 'FRIEND_SELF_REQUEST', {
        displayName: 'stage5alice',
      });
      await expectApiError('POST', '/friends/requests', userA.id, 404, 'USER_NOT_FOUND', {
        displayName: 'NoSuchDisplayName',
      });
      await expectApiError('POST', '/friends/requests', userA.id, 400, 'VALIDATION_ERROR', {
        email: userB.email,
      });

      const foreignAccept = await expectApiError(
        'POST',
        `/friends/requests/${friendRequestId}/accept`,
        userC.id,
        404,
        'NOT_FOUND',
      );
      const missingAccept = await expectApiError(
        'POST',
        '/friends/requests/nonexistent-req-id/accept',
        userC.id,
        404,
        'NOT_FOUND',
      );
      expect(foreignAccept.message).toBe('Friend request not found');
      expect(foreignAccept.message).toBe(missingAccept.message);

      const accepted = await apiOk<{ friendship: { id: string; userId: string; displayName: string } }>(
        'POST',
        `/friends/requests/${friendRequestId}/accept`,
        userB.id,
      );
      expect(accepted.friendship).toMatchObject({ userId: userA.id, displayName: userA.displayName });
      const repeatedAccept = await apiOk<{ friendship: { id: string } }>(
        'POST',
        `/friends/requests/${friendRequestId}/accept`,
        userB.id,
      );
      expect(repeatedAccept.friendship.id).toBe(accepted.friendship.id);
      await expectApiError(
        'POST',
        `/friends/requests/${friendRequestId}/decline`,
        userB.id,
        409,
        'FRIEND_REQUEST_PROCESSED',
      );

      // ── Шаг 5: presence AUTO/INVISIBLE, видимость online в GET /friends и запрет приглашения INVISIBLE друга ──
      const overviewAOnline = await apiOk<Stage5FriendsOverview>('GET', '/friends', userA.id);
      expect(overviewAOnline.friends).toEqual([{ userId: userB.id, displayName: userB.displayName, online: true }]);
      expect(overviewAOnline.incoming).toEqual([]);
      expect(overviewAOnline.outgoing).toEqual([]);

      const modeInvisible = await apiOk<{ mode: 'AUTO' | 'INVISIBLE' }>('PATCH', '/friends/presence-mode', userB.id, {
        mode: 'INVISIBLE',
      });
      expect(modeInvisible).toEqual({ mode: 'INVISIBLE' });
      await vi.waitFor(() => expect(presenceA.length).toBe(1));
      expect(friendsPresenceUpdatedSchema.parse(presenceA[0])).toEqual({ userId: userB.id, online: false });
      expect(clientB2.connected).toBe(true);
      expect(presenceB).toHaveLength(0);
      const overviewBInvisibleToA = await apiOk<Stage5FriendsOverview>('GET', '/friends', userA.id);
      expect(overviewBInvisibleToA.friends[0]!.online).toBe(false);

      const room2 = unwrapSocketOk(await emitSocketAck<RoomView>(clientA2, ROOM_EVENTS.CREATE, {}));
      const roomCode2 = room2.roomCode;
      const offlineInvite = expectSocketError(
        await emitSocketAck(clientA2, INVITE_EVENTS.SEND, { roomCode: roomCode2, inviteeId: userB.id }),
        ERROR_CODES.FRIEND_OFFLINE,
      );
      expect(offlineInvite.message).toBe('Friend is offline');
      expect(await prisma.battleInvite.count()).toBe(0);

      await apiOk<{ mode: 'AUTO' | 'INVISIBLE' }>('PATCH', '/friends/presence-mode', userB.id, { mode: 'AUTO' });
      await vi.waitFor(() => expect(presenceA.length).toBe(2));
      expect(friendsPresenceUpdatedSchema.parse(presenceA[1])).toEqual({ userId: userB.id, online: true });

      // ── Шаг 6: приглашение друга, accept через существующий join flow, второй матч с surrender (FORFEITED) ──
      const inviteNewB: unknown[] = [];
      const inviteNewA: unknown[] = [];
      const inviteUpdatedA: BattleInviteView[] = [];
      const inviteUpdatedB: BattleInviteView[] = [];
      clientB2.on(INVITE_EVENTS.NEW, (p: unknown) => {
        battleInviteEventPayloadSchema.parse(p);
        inviteNewB.push(p);
      });
      clientA2.on(INVITE_EVENTS.NEW, (p: unknown) => inviteNewA.push(p));
      clientA2.on(INVITE_EVENTS.UPDATED, (p: unknown) => {
        inviteUpdatedA.push(battleInviteEventPayloadSchema.parse(p).invite);
      });
      clientB2.on(INVITE_EVENTS.UPDATED, (p: unknown) => {
        inviteUpdatedB.push(battleInviteEventPayloadSchema.parse(p).invite);
      });

      const sent2 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA2, INVITE_EVENTS.SEND, {
          roomCode: roomCode2,
          inviteeId: userB.id,
        }),
      );
      expect(sent2.invite.roomCode).toBe(roomCode2);
      await vi.waitFor(() => expect(inviteNewB).toHaveLength(1));
      expect(inviteNewA).toHaveLength(0);
      expectNoPrivateFriendFields(inviteNewB[0], 'inviteNewB');

      // Принятие приглашения с сокета clientB2 -> ack RoomView напрямую, socket уже в комнате.
      const acceptedRoom2 = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB2, INVITE_EVENTS.ACCEPT, { inviteId: sent2.invite.id }),
      );
      expect(acceptedRoom2.roomCode).toBe(roomCode2);
      expect(acceptedRoom2.status).toBe('PENDING');
      expect(acceptedRoom2.players.map((p) => p.id)).toEqual(expect.arrayContaining([userA.id, userB.id]));
      await vi.waitFor(() => {
        expect(inviteUpdatedA.some((i) => i.id === sent2.invite.id && i.status === 'ACCEPTED')).toBe(true);
        expect(inviteUpdatedB.some((i) => i.id === sent2.invite.id && i.status === 'ACCEPTED')).toBe(true);
      });

      unwrapSocketOk(await emitSocketAck<RoomView>(clientA2, ROOM_EVENTS.READY, { roomCode: roomCode2, ready: true }));
      unwrapSocketOk(await emitSocketAck<RoomView>(clientB2, ROOM_EVENTS.READY, { roomCode: roomCode2, ready: true }));
      unwrapSocketOk(await emitSocketAck<RoomView>(clientA2, ROOM_EVENTS.START, { roomCode: roomCode2 }));
      unwrapSocketOk(
        await emitSocketAck<RoomView>(
          clientA2,
          ROOM_EVENTS.PLACEMENT,
          toPlacementPayload(roomCode2, makeStage5PreparedPlacement()),
        ),
      );
      const placed2 = unwrapSocketOk(
        await emitSocketAck<RoomView>(
          clientB2,
          ROOM_EVENTS.PLACEMENT,
          toPlacementPayload(roomCode2, makeStage5PreparedPlacement()),
        ),
      );
      expect(placed2.status).toBe('IN_PROGRESS');
      expect(placed2.game?.currentTurnUserId).toBe(userA.id);

      // Ход A: топит однопалубник id=0 у B (1 попадание), затем промахивает -> ход переходит к B.
      const hitShipZero = unwrapSocketOk(
        await emitSocketAck<ShotResult>(clientA2, GAME_EVENTS.SHOT, {
          roomCode: roomCode2,
          x: targets.size1ShipCell.x,
          y: targets.size1ShipCell.y,
        }),
      );
      expect(hitShipZero.view.game.currentTurnUserId).toBe(userA.id);
      const missA2 = unwrapSocketOk(
        await emitSocketAck<ShotResult>(clientA2, GAME_EVENTS.SHOT, {
          roomCode: roomCode2,
          x: targets.safeMissCells[5]!.x,
          y: targets.safeMissCells[5]!.y,
        }),
      );
      expect(missA2.view.game.currentTurnUserId).toBe(userB.id);

      const surrenderedRoom = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB2, ROOM_EVENTS.SURRENDER, { roomCode: roomCode2 }),
      );
      expect(surrenderedRoom.status).toBe('FORFEITED');
      expect(surrenderedRoom.winnerId).toBe(userA.id);
      expect(roomStatesB2.some((r) => r.roomCode === roomCode2 && r.status === 'FORFEITED')).toBe(true);
      await vi.waitFor(() => expect(gameEventsB2.some((g) => g.game.status === 'FORFEITED')).toBe(true));

      // Второй матч в БД: FORFEITED, live-флаги, пересчёт рейтинга от 1016 / 984.
      const delta2 = calculateRatingDeltas(1016, 984);
      expect(delta2.winnerDelta).toBeGreaterThanOrEqual(1);
      const expectedAfterA2 = 1016 + delta2.winnerDelta;
      const expectedAfterB2 = 984 - delta2.winnerDelta;

      const match2Row = await prisma.match.findUniqueOrThrow({
        where: { gameId: (await prisma.game.findUniqueOrThrow({ where: { roomCode: roomCode2 } })).id },
        include: { participants: true },
      });
      expect(match2Row.status).toBe('FORFEITED');
      expect(match2Row.source).toBe('LIVE');
      const part2A = match2Row.participants.find((p) => p.userId === userA.id)!;
      const part2B = match2Row.participants.find((p) => p.userId === userB.id)!;
      expect({ shots: part2A.shots, hits: part2A.hits, misses: part2A.misses, result: part2A.result }).toEqual({
        shots: 2,
        hits: 1,
        misses: 1,
        result: 'WIN',
      });
      expect({ shots: part2B.shots, hits: part2B.hits, misses: part2B.misses, result: part2B.result }).toEqual({
        shots: 0,
        hits: 0,
        misses: 0,
        result: 'LOSS',
      });
      expect(part2A.ratingAfter).toBe(expectedAfterA2);
      expect(part2B.ratingAfter).toBe(expectedAfterB2);

      // История обоих игроков содержит оба матча и сортируется finishedAt DESC.
      const histA2 = await apiOk<Stage5MatchHistory>('GET', '/matches', userA.id);
      expect(histA2.pagination.total).toBe(2);
      expect(new Set(histA2.items.map((i) => i.id))).toEqual(new Set([match1Row.id, match2Row.id]));
      expect(Date.parse(histA2.items[0]!.finishedAt)).toBeGreaterThanOrEqual(Date.parse(histA2.items[1]!.finishedAt));
      const summary2A = histA2.items.find((i) => i.id === match2Row.id)!;
      expect(summary2A).toMatchObject({
        status: 'FORFEITED',
        result: 'win',
        shots: 2,
        hits: 1,
        misses: 1,
        accuracy: 0.5,
        rating: { before: 1016, after: expectedAfterA2, delta: delta2.winnerDelta },
      });

      const histB2Loss = await apiOk<Stage5MatchHistory>('GET', '/matches?result=loss', userB.id);
      expect(histB2Loss.items.map((i) => i.id)).toEqual(expect.arrayContaining([match1Row.id, match2Row.id]));
      const summary2B = histB2Loss.items.find((i) => i.id === match2Row.id)!;
      expect(summary2B).toMatchObject({ status: 'FORFEITED', result: 'loss', shots: 0, accuracy: null });

      // Приватность снимков незавершённого флота: у победителя A виден только 1 потопленный корабль B, а не все 10.
      const detailA2 = await apiOk<Stage5MatchDetail>('GET', `/matches/${match2Row.id}`, userA.id);
      expect(detailA2.boards.own?.cells).toHaveLength(100);
      expect(detailA2.boards.own?.ships).toHaveLength(10);
      expect(detailA2.boards.own?.ships.every((s) => !s.sunk)).toBe(true);
      expect(detailA2.boards.opponent?.ships).toHaveLength(1);
      expect(detailA2.boards.opponent?.ships[0]).toMatchObject({ id: 0, size: 1, sunk: true });
      expect(detailA2.boards.opponent?.cells.length).toBeGreaterThan(0);
      expect(detailA2.boards.opponent?.cells.every((c) => c.state !== 'empty')).toBe(true);
      for (const survivingCell of targets.allShipCells.filter(
        (c) => !(c.x === targets.size1ShipCell.x && c.y === targets.size1ShipCell.y),
      )) {
        expect(detailA2.boards.opponent?.cells.some((c) => c.x === survivingCell.x && c.y === survivingCell.y)).toBe(
          false,
        );
      }

      const detailB2 = await apiOk<Stage5MatchDetail>('GET', `/matches/${match2Row.id}`, userB.id);
      expect(detailB2.boards.own?.cells).toHaveLength(100);
      expect(detailB2.boards.own?.ships.filter((s) => s.sunk).map((s) => s.id)).toEqual([0]);
      expect(detailB2.you).toMatchObject({
        shots: 0,
        hits: 0,
        misses: 0,
        accuracy: null,
        shipStats: { '1': 0, '2': 0, '3': 0, '4': 0 },
      });

      // Расширенная статистика и рейтинг после двух матчей (формулы Elo, взвешенная точность и shipsSunk).
      const statsA2 = await apiOk<Stage5ExtendedStats>('GET', '/auth/me/stats/extended', userA.id);
      expect(statsA2).toMatchObject({
        matches: 2,
        wins: 2,
        losses: 0,
        winRate: 1,
        currentStreak: { result: 'win', length: 2 },
        bestStreak: { result: 'win', length: 2 },
        shipsSunk: { '1': 5, '2': 3, '3': 2, '4': 1 },
        previousPeriod: null,
      });
      expect(statsA2.avgAccuracy).toBeCloseTo(21 / 24, 12);
      expect(statsA2.matchesByDay.reduce((sum, row) => sum + row.count, 0)).toBe(2);

      const statsB2 = await apiOk<Stage5ExtendedStats>('GET', '/auth/me/stats/extended', userB.id);
      expect(statsB2).toMatchObject({
        matches: 2,
        wins: 0,
        losses: 2,
        winRate: 0,
        avgAccuracy: 0,
        currentStreak: { result: 'loss', length: 2 },
        bestStreak: { result: 'loss', length: 2 },
        shipsSunk: { '1': 0, '2': 0, '3': 0, '4': 0 },
      });

      const board2A = await apiOk<Stage5RatingList>('GET', '/rating', userA.id);
      expect(board2A.items.map((r) => [r.rank, r.userId, r.rating, r.wins, r.losses])).toEqual([
        [1, userA.id, expectedAfterA2, 2, 0],
        [2, userB.id, expectedAfterB2, 0, 2],
      ]);
      expect(board2A.me).toMatchObject({
        ranked: true,
        rank: 1,
        rating: expectedAfterA2,
        matchesPlayed: 2,
      });
      const board2C = await apiOk<Stage5RatingList>('GET', '/rating', userC.id);
      expect(board2C.me.ranked).toBe(false);
      expect(board2C.items.every((r) => r.userId !== userC.id)).toBe(true);

      // ── Шаг 7: удаление друга не затрагивает историю, рейтинг, счётчики и статистику; посторонний получил 0 push ──
      const removedPushA: unknown[] = [];
      const removedPushB: unknown[] = [];
      clientA2.on(FRIENDS_EVENTS.FRIEND_REMOVED, (p: unknown) => removedPushA.push(p));
      clientB2.on(FRIENDS_EVENTS.FRIEND_REMOVED, (p: unknown) => removedPushB.push(p));

      await apiOk<void>('DELETE', `/friends/${userB.id}`, userA.id, undefined, 204);
      await vi.waitFor(() => {
        expect(removedPushA).toHaveLength(1);
        expect(removedPushB).toHaveLength(1);
      });
      expect(friendsFriendRemovedPayloadSchema.parse(removedPushA[0])).toEqual({ friendId: userB.id });
      expect(friendsFriendRemovedPayloadSchema.parse(removedPushB[0])).toEqual({ friendId: userA.id });

      const friendsAfterDeleteA = await apiOk<Stage5FriendsOverview>('GET', '/friends', userA.id);
      const friendsAfterDeleteB = await apiOk<Stage5FriendsOverview>('GET', '/friends', userB.id);
      expect(friendsAfterDeleteA.friends).toEqual([]);
      expect(friendsAfterDeleteB.friends).toEqual([]);

      // Приглашать бывшего друга больше нельзя (NOT_FRIENDS на свежей PENDING-комнате отправителя).
      const roomOfBAfterUnfriend = unwrapSocketOk(await emitSocketAck<RoomView>(clientB2, ROOM_EVENTS.CREATE, {}));
      const sendAfterUnfriend = expectSocketError(
        await emitSocketAck(clientB2, INVITE_EVENTS.SEND, {
          roomCode: roomOfBAfterUnfriend.roomCode,
          inviteeId: userA.id,
        }),
        ERROR_CODES.NOT_FRIENDS,
      );
      expect(sendAfterUnfriend.message).toBe('You can only invite friends');

      const histAAfterUnfriend = await apiOk<Stage5MatchHistory>('GET', '/matches', userA.id);
      const statsAAfterUnfriend = await apiOk<Stage5ExtendedStats>('GET', '/auth/me/stats/extended', userA.id);
      const statsBAfterUnfriend = await apiOk<Stage5ExtendedStats>('GET', '/auth/me/stats/extended', userB.id);
      expect(histAAfterUnfriend.pagination.total).toBe(2);
      expect(statsAAfterUnfriend).toEqual(statsA2);
      expect(statsBAfterUnfriend).toEqual(statsB2);

      expect(outsiderPush).toHaveLength(0);
      expectNoPrivateFriendFields(friendsAfterDeleteA, 'friendsAfterDeleteA');
      expect(await prisma.match.count()).toBe(2);
      expect(await prisma.matchParticipant.count()).toBe(4);
      expect(await prisma.ratingChange.count()).toBe(4);
      expect(await prisma.battleInvite.count()).toBe(1);
      expect(await prisma.battleInvite.findUniqueOrThrow({ where: { id: sent2.invite.id } })).toMatchObject({
        status: 'ACCEPTED',
      });
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('keeps invitee IN_PROGRESS battle, Socket.IO room membership and live game flow intact on invite:accept CONFLICT', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 10_000, BATTLE_INVITE_TTL_MS: 60_000 });

    const uB = await createUser('st5-busy-b');
    const uD = await createUser('st5-busy-opp-d');
    const uC = await createUser('st5-busy-host-c');
    await befriendUsers(uB.id, uC.id);

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const c = await openAuthedSocket(port, uid);
      clients.push(c);
      return c;
    };

    try {
      const clientB = await open(uB.id);
      const clientD = await open(uD.id);
      const clientC = await open(uC.id);

      // Real IN_PROGRESS battle in roomB where B is player1 and D is player2.
      const roomB = unwrapSocketOk(await emitSocketAck<RoomView>(clientB, ROOM_EVENTS.CREATE, {}));
      const roomBCode = roomB.roomCode;
      unwrapSocketOk(await emitSocketAck<RoomView>(clientD, ROOM_EVENTS.JOIN, { roomCode: roomBCode }));
      const placedB = await progressRoomToInProgress(roomBCode, clientB, clientD);
      expect(placedB.players.map((p) => p.id).toSorted()).toEqual([uB.id, uD.id].toSorted());
      const initialTurnUserId = placedB.game?.currentTurnUserId;
      expect(initialTurnUserId).toBeTruthy();

      const gameStatesB = trackGameStates(clientB);
      const roomStatesB: RoomView[] = [];
      const inviteNewB: BattleInviteView[] = [];
      const inviteUpdatedB: BattleInviteView[] = [];
      clientB.on(ROOM_EVENTS.STATE, (v: RoomView) => roomStatesB.push(v));
      clientB.on(INVITE_EVENTS.NEW, (p: unknown) => inviteNewB.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientB.on(INVITE_EVENTS.UPDATED, (p: unknown) =>
        inviteUpdatedB.push(battleInviteEventPayloadSchema.parse(p).invite),
      );

      const gameBBefore = await prisma.game.findUniqueOrThrow({ where: { roomCode: roomBCode } });
      const sidB = clientB.id!;
      expect(server.io.sockets.adapter.rooms.get(roomBCode)?.has(sidB)).toBe(true);

      // Initiator C (friend of B) has own PENDING room roomC and invites B while B is in battle (allowed).
      const roomC = unwrapSocketOk(await emitSocketAck<RoomView>(clientC, ROOM_EVENTS.CREATE, {}));
      const roomCCode = roomC.roomCode;
      const sendRaw = await emitSocketAck<{ invite: BattleInviteView }>(clientC, INVITE_EVENTS.SEND, {
        roomCode: roomCCode,
        inviteeId: uB.id,
      });
      expect(sendRaw.success).toBe(true);
      expectNoPrivateFriendFields(sendRaw, 'sendToBusyInviteeAck');
      const sent = unwrapSocketOk(sendRaw);
      expect(sent.invite.status).toBe('PENDING');

      await vi.waitFor(() => expect(inviteNewB.map((i) => i.id)).toContain(sent.invite.id));
      const inviteBefore = await readInviteStatus(sent.invite.id);
      expect(inviteBefore).toMatchObject({ status: 'PENDING', version: 0, respondedAt: null });

      // B accepts C's invite -> CONFLICT, current game and invite untouched.
      const acceptAck = await emitSocketAck<RoomView>(clientB, INVITE_EVENTS.ACCEPT, { inviteId: sent.invite.id });
      const conflictErr = expectSocketError(acceptAck, ERROR_CODES.CONFLICT);
      expect(conflictErr.message).toBe('Player already has an active game');

      const inviteAfter = await readInviteStatus(sent.invite.id);
      expect(inviteAfter).toEqual(inviteBefore);

      const gameCAfter = await prisma.game.findUniqueOrThrow({ where: { roomCode: roomCCode } });
      expect(gameCAfter).toMatchObject({ status: 'PENDING', player1Id: uC.id, player2Id: null });

      const gameBAfter = await prisma.game.findUniqueOrThrow({ where: { roomCode: roomBCode } });
      expect(gameBAfter).toMatchObject({
        id: gameBBefore.id,
        status: 'IN_PROGRESS',
        player1Id: uB.id,
        player2Id: uD.id,
      });
      expect(gameBAfter.startedAt?.getTime()).toBe(gameBBefore.startedAt?.getTime());
      expect(await prisma.battleInvite.count({ where: { status: { in: ['ACCEPTED', 'CANCELLED'] } } })).toBe(0);
      expect(inviteUpdatedB.filter((i) => i.id === sent.invite.id)).toHaveLength(0);

      // Socket.IO adapter room membership unchanged: still in roomB, never joined roomC.
      expect(server.io.sockets.adapter.rooms.get(roomBCode)?.has(sidB)).toBe(true);
      expect(server.io.sockets.adapter.rooms.get(roomCCode)?.has(sidB) ?? false).toBe(false);
      expect(server.io.sockets.adapter.rooms.get(userRoom(uB.id))?.has(sidB)).toBe(true);

      // Live battle actions still work and game:state reaches B's socket after failed accept.
      const targets = getStage5TargetCoordinates();
      let missIndex = 0;
      const shootMiss = async (client: ClientSocket) => {
        const cell = targets.safeMissCells[missIndex++]!;
        return unwrapSocketOk(
          await emitSocketAck<ShotResult>(client, GAME_EVENTS.SHOT, { roomCode: roomBCode, x: cell.x, y: cell.y }),
        );
      };

      if (initialTurnUserId !== uB.id) {
        const oppShot = await shootMiss(clientD);
        expect(oppShot.view.game.status).toBe('IN_PROGRESS');
        expect(oppShot.view.game.currentTurnUserId).toBe(uB.id);
      }
      const bShot = await shootMiss(clientB);
      expect(bShot.view.game.status).toBe('IN_PROGRESS');
      expect(bShot.view.game.currentTurnUserId).toBe(uD.id);

      await vi.waitFor(() => {
        expect(gameStatesB.some((g) => g.game.status === 'IN_PROGRESS' && g.game.currentTurnUserId === uD.id)).toBe(
          true,
        );
      });

      // B can also room:reconnect into the same IN_PROGRESS battle and receives room:state.
      const reconnectedB = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB, ROOM_EVENTS.RECONNECT, { roomCode: roomBCode }),
      );
      expect(reconnectedB.status).toBe('IN_PROGRESS');
      expect(reconnectedB.roomCode).toBe(roomBCode);
      expect(reconnectedB.players.find((p) => p.id === uB.id)?.connected).toBe(true);
      await vi.waitFor(() => {
        expect(roomStatesB.some((v) => v.roomCode === roomBCode && v.status === 'IN_PROGRESS')).toBe(true);
      });

      expect((await prisma.game.findUniqueOrThrow({ where: { roomCode: roomBCode } })).status).toBe('IN_PROGRESS');
      expect(await readInviteStatus(sent.invite.id)).toEqual(inviteBefore);
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await sleepMs(80);
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('delivers EXPIRED invite push over real sockets on TTL timer and on lazy overdue invite:accept (410 code)', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 10_000, BATTLE_INVITE_TTL_MS: 400 });

    const uA = await createUser('st5-ttl-a');
    const uB = await createUser('st5-ttl-b');
    await befriendUsers(uA.id, uB.id);

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const c = await openAuthedSocket(port, uid);
      clients.push(c);
      return c;
    };

    try {
      const clientA = await open(uA.id);
      const clientB = await open(uB.id);
      const updatedA: BattleInviteView[] = [];
      const updatedB: BattleInviteView[] = [];
      const newB: BattleInviteView[] = [];
      clientA.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedA.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientB.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedB.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientB.on(INVITE_EVENTS.NEW, (p: unknown) => newB.push(battleInviteEventPayloadSchema.parse(p).invite));

      const roomA = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));

      // (a1) Scheduled TTL expiry pushes invite:updated EXPIRED to BOTH connected sockets.
      const sendRaw = await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
        roomCode: roomA.roomCode,
        inviteeId: uB.id,
      });
      expect(sendRaw.success).toBe(true);
      expectNoPrivateFriendFields(sendRaw, 'ttlSendAck');
      const sent1 = unwrapSocketOk(sendRaw);
      await vi.waitFor(() => expect(newB.map((i) => i.id)).toContain(sent1.invite.id));

      await vi.waitFor(
        () => {
          expect(updatedA.some((i) => i.id === sent1.invite.id && i.status === 'EXPIRED')).toBe(true);
          expect(updatedB.some((i) => i.id === sent1.invite.id && i.status === 'EXPIRED')).toBe(true);
        },
        { timeout: 3_000, interval: 25 },
      );
      const expired1 = await readInviteStatus(sent1.invite.id);
      expect(expired1?.status).toBe('EXPIRED');
      expect(expired1?.version).toBe(1);
      expect(expired1?.respondedAt).not.toBeNull();

      const acceptExpiredAck = await emitSocketAck<RoomView>(clientB, INVITE_EVENTS.ACCEPT, {
        inviteId: sent1.invite.id,
      });
      expectSocketError(acceptExpiredAck, ERROR_CODES.INVITE_EXPIRED);
      await sleepMs(60);
      expect(updatedA.filter((i) => i.id === sent1.invite.id && i.status === 'EXPIRED')).toHaveLength(1);
      expect(updatedB.filter((i) => i.id === sent1.invite.id && i.status === 'EXPIRED')).toHaveLength(1);
      expect((await readInviteStatus(sent1.invite.id))?.version).toBe(1);

      // (a2) Lazy invite:accept on an overdue PENDING row (inserted directly, so no expiry timer scheduled
      // and 60s periodic cleanup cannot pre-empt it): transitions DB to EXPIRED and pushes both parties.
      const gameA = await prisma.game.findUniqueOrThrow({ where: { roomCode: roomA.roomCode } });
      const overdue = await prisma.battleInvite.create({
        data: {
          initiatorId: uA.id,
          inviteeId: uB.id,
          gameId: gameA.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() - 10_000),
        },
      });
      updatedA.length = 0;
      updatedB.length = 0;

      const lazyAcceptAck = await emitSocketAck<RoomView>(clientB, INVITE_EVENTS.ACCEPT, { inviteId: overdue.id });
      expectSocketError(lazyAcceptAck, ERROR_CODES.INVITE_EXPIRED);
      expect(lazyAcceptAck).toMatchObject({
        success: false,
        code: ERROR_CODES.INVITE_EXPIRED,
        message: 'Invite has expired',
      });

      const overdueAfter = await readInviteStatus(overdue.id);
      expect(overdueAfter?.status).toBe('EXPIRED');
      expect(overdueAfter?.version).toBe(1);
      expect(overdueAfter?.respondedAt).not.toBeNull();

      await vi.waitFor(() => {
        expect(updatedA.filter((i) => i.id === overdue.id && i.status === 'EXPIRED')).toHaveLength(1);
        expect(updatedB.filter((i) => i.id === overdue.id && i.status === 'EXPIRED')).toHaveLength(1);
      });
      expectNoPrivateFriendFields(updatedA, 'lazyExpiredPushesA');
      expectNoPrivateFriendFields(updatedB, 'lazyExpiredPushesB');

      // Service-level check confirms HTTP status code 410 on InviteService error and no duplicate push.
      const serverInviteService = server.app.get('inviteService') as InviteService;
      await expect(
        serverInviteService.acceptInvite(uB.id, overdue.id, async (code) => {
          throw new Error(`unexpected enterRoom for ${code}`);
        }),
      ).rejects.toMatchObject({ statusCode: 410, code: ERROR_CODES.INVITE_EXPIRED });
      await sleepMs(60);
      expect(updatedA.filter((i) => i.id === overdue.id)).toHaveLength(1);
      expect(updatedB.filter((i) => i.id === overdue.id)).toHaveLength(1);
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await sleepMs(50);
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('rejects initiator self-accept identically to foreign 404, blocks spoofed invite:send and keeps acks private-field free', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 10_000, BATTLE_INVITE_TTL_MS: 60_000 });

    const uA = await createUser('st5-priv-a');
    const uB = await createUser('st5-priv-b');
    const uF = await createUser('st5-priv-f');
    const uOut = await createUser('st5-priv-out');
    await befriendUsers(uA.id, uB.id);
    await befriendUsers(uA.id, uF.id);

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const c = await openAuthedSocket(port, uid);
      clients.push(c);
      return c;
    };

    try {
      const clientA = await open(uA.id);
      const clientB = await open(uB.id);
      const clientF = await open(uF.id);
      const clientOut = await open(uOut.id);

      const newB: BattleInviteView[] = [];
      const newF: BattleInviteView[] = [];
      const updatedA: BattleInviteView[] = [];
      const updatedB: BattleInviteView[] = [];
      clientB.on(INVITE_EVENTS.NEW, (p: unknown) => newB.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientF.on(INVITE_EVENTS.NEW, (p: unknown) => newF.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientA.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedA.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientB.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedB.push(battleInviteEventPayloadSchema.parse(p).invite));

      const roomA = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      const roomACode = roomA.roomCode;

      const sendRaw = await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
        roomCode: roomACode,
        inviteeId: uB.id,
      });
      expect(sendRaw.success).toBe(true);
      expectNoPrivateFriendFields(sendRaw, 'inviteSendAck');
      const inviteId = unwrapSocketOk(sendRaw).invite.id;
      await vi.waitFor(() => expect(newB).toHaveLength(1));

      // Spoofed userId/initiatorId fields inside invite:send are rejected by strict Zod before any service logic:
      // even the non-host clientB gets VALIDATION_ERROR (not FORBIDDEN) and never impersonates host A.
      expectSocketError(
        await emitSocketAck(clientB, INVITE_EVENTS.SEND, {
          roomCode: roomACode,
          inviteeId: uB.id,
          initiatorId: uA.id,
        }),
        ERROR_CODES.VALIDATION_ERROR,
      );
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, {
          roomCode: roomACode,
          inviteeId: uF.id,
          userId: uB.id,
          initiatorId: uB.id,
        }),
        ERROR_CODES.VALIDATION_ERROR,
      );
      await sleepMs(60);
      expect(await prisma.battleInvite.count()).toBe(1);
      expect(newB).toHaveLength(1);
      expect(newF).toHaveLength(0);

      // Initiator A self-accept and foreign third party accept get byte-identical 404 NOT_FOUND.
      const selfErr = expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.ACCEPT, { inviteId }),
        ERROR_CODES.NOT_FOUND,
      );
      const foreignErr = expectSocketError(
        await emitSocketAck(clientOut, INVITE_EVENTS.ACCEPT, { inviteId }),
        ERROR_CODES.NOT_FOUND,
      );
      expect(selfErr).toEqual({ code: ERROR_CODES.NOT_FOUND, message: 'Invite not found' });
      expect(foreignErr).toEqual(selfErr);

      expect(await readInviteStatus(inviteId)).toEqual({ status: 'PENDING', version: 0, respondedAt: null });
      expect(updatedA).toHaveLength(0);
      expect(updatedB).toHaveLength(0);

      // decline / cancel / accept ack payloads carry no private fields anywhere.
      const declineRaw = await emitSocketAck<{ invite: BattleInviteView }>(clientB, INVITE_EVENTS.DECLINE, {
        inviteId,
      });
      expect(declineRaw.success).toBe(true);
      expect(unwrapSocketOk(declineRaw).invite.status).toBe('DECLINED');
      expectNoPrivateFriendFields(declineRaw, 'inviteDeclineAck');

      const sent2 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: roomACode,
          inviteeId: uB.id,
        }),
      );
      const cancelRaw = await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.CANCEL, {
        inviteId: sent2.invite.id,
      });
      expect(cancelRaw.success).toBe(true);
      expect(unwrapSocketOk(cancelRaw).invite.status).toBe('CANCELLED');
      expectNoPrivateFriendFields(cancelRaw, 'inviteCancelAck');

      const sent3 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: roomACode,
          inviteeId: uF.id,
        }),
      );
      const acceptRaw = await emitSocketAck<RoomView>(clientF, INVITE_EVENTS.ACCEPT, { inviteId: sent3.invite.id });
      expect(acceptRaw.success).toBe(true);
      expectNoPrivateFriendFields(acceptRaw, 'inviteAcceptAck');
      const acceptView = unwrapSocketOk(acceptRaw);
      expect(acceptView.roomCode).toBe(roomACode);
      expect(acceptView.players.map((p) => p.id).toSorted()).toEqual([uA.id, uF.id].toSorted());
      expectNoPrivateFriendFields(acceptView.players, 'inviteAcceptPlayers');
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await sleepMs(50);
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('replays invite:accept on ACCEPTED invite in IN_PROGRESS without version/respondedAt change or duplicate push', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 10_000, BATTLE_INVITE_TTL_MS: 60_000 });

    const uA = await createUser('st5-replay-a');
    const uB = await createUser('st5-replay-b');
    await befriendUsers(uA.id, uB.id);

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const c = await openAuthedSocket(port, uid);
      clients.push(c);
      return c;
    };

    try {
      const clientA = await open(uA.id);
      const clientB = await open(uB.id);
      const updatedA: BattleInviteView[] = [];
      const updatedB: BattleInviteView[] = [];
      const roomStatesB: RoomView[] = [];
      clientA.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedA.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientB.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedB.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientB.on(ROOM_EVENTS.STATE, (v: RoomView) => roomStatesB.push(v));

      const roomA = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      const roomACode = roomA.roomCode;
      const sent = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: roomACode,
          inviteeId: uB.id,
        }),
      );
      expectNoPrivateFriendFields(sent, 'replaySendData');

      const acceptedView = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB, INVITE_EVENTS.ACCEPT, { inviteId: sent.invite.id }),
      );
      expect(acceptedView.status).toBe('PENDING');
      expectNoPrivateFriendFields(acceptedView, 'firstAcceptView');

      const placed = await progressRoomToInProgress(roomACode, clientA, clientB);
      expect(placed.status).toBe('IN_PROGRESS');
      await vi.waitFor(() => {
        expect(updatedA.filter((i) => i.id === sent.invite.id && i.status === 'ACCEPTED')).toHaveLength(1);
        expect(updatedB.filter((i) => i.id === sent.invite.id && i.status === 'ACCEPTED')).toHaveLength(1);
      });

      const storedBefore = await readInviteStatus(sent.invite.id);
      expect(storedBefore).toMatchObject({ status: 'ACCEPTED', version: 1 });
      const countsBefore = { a: updatedA.length, b: updatedB.length };
      const roomStatesBefore = roomStatesB.length;

      // Replay on same socket after battle started -> reconnect path returns IN_PROGRESS RoomView of same room.
      const replayAck = await emitSocketAck<RoomView>(clientB, INVITE_EVENTS.ACCEPT, { inviteId: sent.invite.id });
      expect(replayAck.success).toBe(true);
      expectNoPrivateFriendFields(replayAck, 'replayAcceptAck');
      const replayView = unwrapSocketOk(replayAck);
      expect(replayView.roomCode).toBe(roomACode);
      expect(replayView.status).toBe('IN_PROGRESS');
      expect(replayView.players.map((p) => p.id).toSorted()).toEqual([uA.id, uB.id].toSorted());

      // Socket still attached to Socket.IO room and receives room:state broadcast from replay.
      await vi.waitFor(() => expect(roomStatesB.length).toBeGreaterThan(roomStatesBefore));
      expect(server.io.sockets.adapter.rooms.get(roomACode)?.has(clientB.id!)).toBe(true);

      // Replay from a second tab of B also returns same room IN_PROGRESS without touching invite state.
      const clientB2 = await open(uB.id);
      const replaySecondTabAck = await emitSocketAck<RoomView>(clientB2, INVITE_EVENTS.ACCEPT, {
        inviteId: sent.invite.id,
      });
      expect(replaySecondTabAck.success).toBe(true);
      const replaySecondTab = unwrapSocketOk(replaySecondTabAck);
      expect(replaySecondTab.roomCode).toBe(roomACode);
      expect(replaySecondTab.status).toBe('IN_PROGRESS');
      expect(server.io.sockets.adapter.rooms.get(roomACode)?.has(clientB2.id!)).toBe(true);

      await sleepMs(100);
      const afterReplay = await readInviteStatus(sent.invite.id);
      expect(afterReplay?.version).toBe(storedBefore?.version);
      expect(afterReplay?.status).toBe('ACCEPTED');
      expect(afterReplay?.respondedAt?.getTime()).toBe(storedBefore?.respondedAt?.getTime());
      expect(updatedA).toHaveLength(countsBefore.a);
      expect(updatedB).toHaveLength(countsBefore.b);
      expect(await prisma.battleInvite.count()).toBe(1);
      expect((await prisma.game.findUniqueOrThrow({ where: { roomCode: roomACode } })).status).toBe('IN_PROGRESS');
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await sleepMs(80);
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('cancels pending invites with DB CANCELLED transition and real socket push on room TTL cleanup and lazy expiry', async () => {
    const savedEnv = { AUTH_BYPASS: env.AUTH_BYPASS };
    Object.assign(env, { AUTH_BYPASS: false });

    const uA = await createUser('st5-rtc-a');
    const uC = await createUser('st5-rtc-c');
    const uB = await createUser('st5-rtc-b');
    await befriendUsers(uA.id, uB.id);
    await befriendUsers(uC.id, uB.id);

    const httpServer = createHttpServer();
    const io = new IoServer(httpServer, { cors: { origin: '*' } });
    const emitToUser = (targetUserId: string, event: string, payload: unknown) => {
      io.to(userRoom(targetUserId)).emit(event, payload);
    };
    const presenceService = new PresenceService({ gracePeriodMs: 10_000, emitToUser });
    const inviteService = new InviteService({ client: prisma, presenceService, emitToUser, ttlMs: 60_000 });
    const roomService = new RoomService(800, 50);
    const lazyRoomService = new RoomService(600, 60_000);

    // Snapshot DB rows inside the close listener AFTER cancelPendingForRoom and BEFORE cleanupExpiredRooms
    // deletes the Game (and cascades BattleInvite), proving invites were persisted CANCELLED, not merely deleted.
    const cancelledSnapshots: Array<{
      roomCode: string;
      rows: Array<{ status: string; version: number; respondedAt: Date | null }>;
    }> = [];
    const wireCloseListener = (rs: RoomService) => {
      rs.setBeforePendingRoomCloseListener(async (roomCode) => {
        await inviteService.cancelPendingForRoom(roomCode);
        const rows = await prisma.battleInvite.findMany({
          where: { game: { roomCode } },
          select: { status: true, version: true, respondedAt: true },
        });
        cancelledSnapshots.push({ roomCode, rows });
      });
    };
    wireCloseListener(roomService);
    wireCloseListener(lazyRoomService);

    registerSocketHandlers(io, roomService, presenceService, inviteService);

    const clients: ClientSocket[] = [];

    try {
      await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
      const port = (httpServer.address() as { port: number }).port;
      const open = async (uid: string) => {
        const c = await openAuthedSocket(port, uid);
        clients.push(c);
        return c;
      };

      const clientA = await open(uA.id);
      const clientB = await open(uB.id);
      const clientC = await open(uC.id);
      await vi.waitFor(() => expect(presenceService.isPresent(uB.id)).toBe(true));

      const newB: BattleInviteView[] = [];
      const updatedA: BattleInviteView[] = [];
      const updatedB: BattleInviteView[] = [];
      const updatedC: BattleInviteView[] = [];
      clientB.on(INVITE_EVENTS.NEW, (p: unknown) => newB.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientA.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedA.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientB.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedB.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientC.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedC.push(battleInviteEventPayloadSchema.parse(p).invite));

      // 1) Periodic RoomService.cleanup() TTL expiry -> CANCELLED in DB and push to both sockets.
      const room1 = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      const room1Code = room1.roomCode;
      const game1 = await prisma.game.findUniqueOrThrow({ where: { roomCode: room1Code } });
      const sent1 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: room1Code,
          inviteeId: uB.id,
        }),
      );
      // Keep invite's own expiresAt far in the future so its TTL timer cannot race room TTL cleanup.
      await prisma.battleInvite.update({
        where: { id: sent1.invite.id },
        data: { expiresAt: new Date(Date.now() + 120_000) },
      });
      await vi.waitFor(() => expect(newB.map((i) => i.id)).toContain(sent1.invite.id));
      expect((await readInviteStatus(sent1.invite.id))?.status).toBe('PENDING');

      roomService.startCleanup();

      await vi.waitFor(
        () => {
          expect(updatedA.some((i) => i.id === sent1.invite.id && i.status === 'CANCELLED')).toBe(true);
          expect(updatedB.some((i) => i.id === sent1.invite.id && i.status === 'CANCELLED')).toBe(true);
        },
        { timeout: 4_000, interval: 20 },
      );

      await vi.waitFor(
        () => {
          const snap1 = cancelledSnapshots.find((s) => s.roomCode === room1Code);
          expect(snap1?.rows).toHaveLength(1);
          expect(snap1?.rows[0]).toMatchObject({ status: 'CANCELLED', version: 1 });
          expect(snap1?.rows[0]?.respondedAt).not.toBeNull();
        },
        { timeout: 4_000, interval: 20 },
      );

      await vi.waitFor(
        async () => {
          expect(await prisma.game.findUnique({ where: { roomCode: room1Code } })).toBeNull();
        },
        { timeout: 3_000, interval: 25 },
      );
      expect(await prisma.battleInvite.count({ where: { id: sent1.invite.id } })).toBe(0);
      expect(await prisma.battleInvite.count({ where: { gameId: game1.id, status: 'PENDING' } })).toBe(0);
      roomService.stopCleanup();

      // 2) Lazy getActiveMeta room TTL expiry (no periodic cleanup timer on lazyRoomService) -> same behaviour.
      const room2View = await lazyRoomService.createRoom(uC.id, 'lazy-host-sock-c');
      const room2Code = room2View.roomCode;
      const sent2 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientC, INVITE_EVENTS.SEND, {
          roomCode: room2Code,
          inviteeId: uB.id,
        }),
      );
      await prisma.battleInvite.update({
        where: { id: sent2.invite.id },
        data: { expiresAt: new Date(Date.now() + 120_000) },
      });
      await vi.waitFor(() => expect(newB.map((i) => i.id)).toContain(sent2.invite.id));

      const room2Row = await prisma.game.findUniqueOrThrow({ where: { roomCode: room2Code } });
      const room2ExpiresMs = room2Row.expiresAt!.getTime();
      await sleepMs(Math.max(0, room2ExpiresMs - Date.now()) + 150);
      // Invite itself is still PENDING (its own TTL did not fire) — only room TTL expired.
      expect((await readInviteStatus(sent2.invite.id))?.status).toBe('PENDING');

      await expect(lazyRoomService.setReady(room2Code, uC.id, true)).rejects.toMatchObject({
        statusCode: 410,
        message: 'Room has expired',
      });

      await vi.waitFor(() => {
        expect(updatedB.some((i) => i.id === sent2.invite.id && i.status === 'CANCELLED')).toBe(true);
        expect(updatedC.some((i) => i.id === sent2.invite.id && i.status === 'CANCELLED')).toBe(true);
      });
      const snap2 = cancelledSnapshots.find((s) => s.roomCode === room2Code);
      expect(snap2?.rows).toHaveLength(1);
      expect(snap2?.rows[0]).toMatchObject({ status: 'CANCELLED', version: 1 });
      expect(snap2?.rows[0]?.respondedAt).not.toBeNull();

      expect(await prisma.game.findUnique({ where: { roomCode: room2Code } })).toBeNull();
      expect(await prisma.battleInvite.count({ where: { id: sent2.invite.id } })).toBe(0);
      expect(await prisma.battleInvite.count({ where: { status: 'PENDING' } })).toBe(0);
      expectNoPrivateFriendFields(updatedB, 'roomTtlCancelPushesB');
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await sleepMs(60);
      roomService.stopCleanup();
      lazyRoomService.stopCleanup();
      inviteService.stop();
      presenceService.stop();
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 2_000);
        void io.close(() => {
          clearTimeout(timer);
          resolve();
        });
      });
      if (httpServer.listening) {
        await new Promise<void>((resolve) => httpServer.close(() => resolve()));
      }
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('enforces account invite:send 10/min shared across two sockets of one account while sparing other users', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 10_000, BATTLE_INVITE_TTL_MS: 60_000 });

    const uA = await createUser('st5-send-rl-a');
    const friends = await Promise.all(Array.from({ length: 11 }, (_, index) => createUser(`st5-send-rl-f${index}`)));
    for (const friend of friends) {
      await befriendUsers(uA.id, friend.id);
    }
    const uOther = await createUser('st5-send-rl-other');
    await befriendUsers(uOther.id, friends[0]!.id);

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const c = await openAuthedSocket(port, uid);
      clients.push(c);
      return c;
    };

    try {
      const sockA1 = await open(uA.id);
      const sockA2 = await open(uA.id);
      const clientOther = await open(uOther.id);
      const friendClients: ClientSocket[] = [];
      for (const friend of friends) {
        friendClients.push(await open(friend.id));
      }
      const serverPresence = server.app.get('presenceService') as PresenceService;
      await vi.waitFor(() => expect(friends.every((f) => serverPresence.isPresent(f.id))).toBe(true));

      const roomA = unwrapSocketOk(await emitSocketAck<RoomView>(sockA1, ROOM_EVENTS.CREATE, {}));
      const roomACode = roomA.roomCode;
      const gameA = await prisma.game.findUniqueOrThrow({ where: { roomCode: roomACode } });

      const newFriend11: unknown[] = [];
      friendClients[10]!.on(INVITE_EVENTS.NEW, (p) => newFriend11.push(p));

      // First 5 invites from socket 1, next 5 from socket 2 — 10 distinct friends (pair limit 5/min never hit).
      for (let i = 0; i < 10; i += 1) {
        const senderSocket = i < 5 ? sockA1 : sockA2;
        const ack = await emitSocketAck<{ invite: BattleInviteView }>(senderSocket, INVITE_EVENTS.SEND, {
          roomCode: roomACode,
          inviteeId: friends[i]!.id,
        });
        expect(ack.success).toBe(true);
        expectNoPrivateFriendFields(ack, `sendAck${i}`);
        const invite = unwrapSocketOk(ack).invite;
        expect(invite.status).toBe('PENDING');
        expect(invite.invitee.userId).toBe(friends[i]!.id);
      }

      const rowsAfter10 = await prisma.battleInvite.findMany({ where: { initiatorId: uA.id } });
      expect(rowsAfter10).toHaveLength(10);
      expect(new Set(rowsAfter10.map((r) => r.inviteeId)).size).toBe(10);
      expect(rowsAfter10.every((r) => r.status === 'PENDING' && r.gameId === gameA.id)).toBe(true);

      // 11th new invite to an untouched 11th friend from either socket of A is RATE_LIMITED and creates no row.
      const eleventhFromSock2 = await emitSocketAck(sockA2, INVITE_EVENTS.SEND, {
        roomCode: roomACode,
        inviteeId: friends[10]!.id,
      });
      expectSocketError(eleventhFromSock2, ERROR_CODES.RATE_LIMITED);
      expect(eleventhFromSock2).toMatchObject({ success: false, code: 'RATE_LIMITED' });

      const eleventhFromSock1 = await emitSocketAck(sockA1, INVITE_EVENTS.SEND, {
        roomCode: roomACode,
        inviteeId: friends[10]!.id,
      });
      expectSocketError(eleventhFromSock1, ERROR_CODES.RATE_LIMITED);

      // Even a repeat to an already-PENDING friend is rejected once account send budget is exhausted.
      const repeatBlocked = await emitSocketAck(sockA1, INVITE_EVENTS.SEND, {
        roomCode: roomACode,
        inviteeId: friends[0]!.id,
      });
      expectSocketError(repeatBlocked, ERROR_CODES.RATE_LIMITED);

      await sleepMs(80);
      expect(await prisma.battleInvite.count({ where: { initiatorId: uA.id } })).toBe(10);
      expect(newFriend11).toHaveLength(0);

      // Another user with its own spare quota sends to a shared friend without interference.
      const roomOther = unwrapSocketOk(await emitSocketAck<RoomView>(clientOther, ROOM_EVENTS.CREATE, {}));
      const otherSend = await emitSocketAck<{ invite: BattleInviteView }>(clientOther, INVITE_EVENTS.SEND, {
        roomCode: roomOther.roomCode,
        inviteeId: friends[0]!.id,
      });
      expect(otherSend.success).toBe(true);
      expect(unwrapSocketOk(otherSend).invite.status).toBe('PENDING');
      expect(await prisma.battleInvite.count({ where: { initiatorId: uOther.id, status: 'PENDING' } })).toBe(1);
      expect(await prisma.battleInvite.count({ where: { initiatorId: uA.id, status: 'PENDING' } })).toBe(10);
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await sleepMs(60);
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('keeps IN_PROGRESS battle and socket alive when friend goes INVISIBLE and restores visibility on AUTO and last-tab grace', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 200, BATTLE_INVITE_TTL_MS: 60_000 });

    const uA = await createUser('st5-inv-a');
    const uB = await createUser('st5-inv-b');
    await befriendUsers(uA.id, uB.id);

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const c = await openAuthedSocket(port, uid);
      clients.push(c);
      return c;
    };

    try {
      const presenceA: Array<{ userId: string; online: boolean }> = [];
      const presenceB: Array<{ userId: string; online: boolean }> = [];
      const clientA = await open(uA.id);
      clientA.on(FRIENDS_EVENTS.PRESENCE_UPDATED, (p: unknown) =>
        presenceA.push(friendsPresenceUpdatedSchema.parse(p)),
      );

      const clientB1 = await open(uB.id);
      clientB1.on(FRIENDS_EVENTS.PRESENCE_UPDATED, (p: unknown) =>
        presenceB.push(friendsPresenceUpdatedSchema.parse(p)),
      );

      const roomA = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      const roomACode = roomA.roomCode;
      unwrapSocketOk(await emitSocketAck<RoomView>(clientB1, ROOM_EVENTS.JOIN, { roomCode: roomACode }));
      const placed = await progressRoomToInProgress(roomACode, clientA, clientB1);
      expect(placed.status).toBe('IN_PROGRESS');

      // B connects a second tab while in battle: multi-tab state stable, no self presence echo to B.
      const clientB2 = await open(uB.id);
      const serverPresence = server.app.get('presenceService') as PresenceService;
      await vi.waitFor(() => expect(serverPresence.activeSocketCount(uB.id)).toBe(2));
      await serverPresence.whenIdle();
      await sleepMs(80);
      presenceA.length = 0;

      const getFriendB = async () => {
        const res = await fetchFriendsHttp<Stage5FriendsOverview>(port, 'GET', '/friends', uA.id);
        expect(res.status).toBe(200);
        expect(res.cacheControl).toContain('no-store');
        expectNoPrivateFriendFields(res.raw, 'friendsOverview');
        return res.data.friends.find((f) => f.userId === uB.id);
      };

      expect((await getFriendB())?.online).toBe(true);

      // Closing one of two tabs does not produce offline push or GET /friends offline even after grace passes.
      clientB2.disconnect();
      await vi.waitFor(() => expect(serverPresence.activeSocketCount(uB.id)).toBe(1));
      await sleepMs(350);
      expect(presenceA.filter((p) => p.userId === uB.id && !p.online)).toEqual([]);
      expect((await getFriendB())?.online).toBe(true);
      expect(clientB1.connected).toBe(true);

      // Switch B to INVISIBLE via real HTTP PATCH during the active battle.
      const gameStatesA = trackGameStates(clientA);
      const gameStatesB = trackGameStates(clientB1);
      presenceA.length = 0;

      const patchInvisible = await fetchFriendsHttp<{ mode: string }>(port, 'PATCH', '/friends/presence-mode', uB.id, {
        mode: 'INVISIBLE',
      });
      expect(patchInvisible.status).toBe(200);
      expect(patchInvisible.data).toEqual({ mode: 'INVISIBLE' });
      expectNoPrivateFriendFields(patchInvisible.raw, 'patchInvisible');

      await vi.waitFor(() => expect(presenceA).toContainEqual({ userId: uB.id, online: false }));
      expect(presenceA.some((p) => p.userId === uB.id && p.online)).toBe(false);
      expect((await getFriendB())?.online).toBe(false);

      // B's socket and Socket.IO game room membership remain intact.
      expect(clientB1.connected).toBe(true);
      expect(serverPresence.activeSocketCount(uB.id)).toBe(1);
      expect(serverPresence.isPresent(uB.id)).toBe(true);
      expect(server.io.sockets.adapter.rooms.get(roomACode)?.has(clientB1.id!)).toBe(true);

      // Both players continue exchanging shots and game:state pushes while B is INVISIBLE.
      const targets = getStage5TargetCoordinates();
      const initialTurn = placed.game?.currentTurnUserId;
      const order: Array<[ClientSocket, number]> =
        initialTurn === uA.id
          ? [
              [clientA, 0],
              [clientB1, 1],
            ]
          : [
              [clientB1, 0],
              [clientA, 1],
            ];
      for (const [client, cellIdx] of order) {
        const cell = targets.safeMissCells[cellIdx]!;
        const shot = unwrapSocketOk(
          await emitSocketAck<ShotResult>(client, GAME_EVENTS.SHOT, {
            roomCode: roomACode,
            x: cell.x,
            y: cell.y,
          }),
        );
        expect(shot.view.game.status).toBe('IN_PROGRESS');
      }
      await vi.waitFor(() => {
        expect(gameStatesA.length).toBeGreaterThanOrEqual(2);
        expect(gameStatesB.length).toBeGreaterThanOrEqual(2);
      });

      const reconnInvisible = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB1, ROOM_EVENTS.RECONNECT, { roomCode: roomACode }),
      );
      expect(reconnInvisible.status).toBe('IN_PROGRESS');
      await sleepMs(60);
      expect((await getFriendB())?.online).toBe(false);
      expect(presenceA.some((p) => p.userId === uB.id && p.online)).toBe(false);

      // Switch back to AUTO -> A receives online: true and GET /friends shows B online again.
      await serverPresence.whenIdle();
      await sleepMs(50);
      presenceA.length = 0;
      const patchAuto = await fetchFriendsHttp<{ mode: string }>(port, 'PATCH', '/friends/presence-mode', uB.id, {
        mode: 'AUTO',
      });
      expect(patchAuto.status).toBe(200);
      expect(patchAuto.data).toEqual({ mode: 'AUTO' });
      await vi.waitFor(() => expect(presenceA).toContainEqual({ userId: uB.id, online: true }));
      expect((await getFriendB())?.online).toBe(true);

      // Disconnecting the last remaining tab transitions to offline only after grace on real DB.
      await serverPresence.whenIdle();
      await sleepMs(50);
      presenceA.length = 0;
      clientB1.disconnect();
      await vi.waitFor(() => expect(serverPresence.activeSocketCount(uB.id)).toBe(0));
      expect(serverPresence.isPresent(uB.id)).toBe(true);
      await vi.waitFor(() => expect(presenceA).toContainEqual({ userId: uB.id, online: false }), { timeout: 3_000 });
      expect((await getFriendB())?.online).toBe(false);

      // Game itself was never terminated by INVISIBLE or disconnects within grace.
      const gameRowEnd = await prisma.game.findUniqueOrThrow({ where: { roomCode: roomACode } });
      expect(gameRowEnd.status).toBe('IN_PROGRESS');
      expect(gameRowEnd.player1Id).toBe(uA.id);
      expect(gameRowEnd.player2Id).toBe(uB.id);
      expect(presenceB.every((p) => p.userId !== uB.id)).toBe(true);
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await sleepMs(80);
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('serves invite:sync over real socket+DB with exact own live PENDING lists, strict schema and outsider isolation', async () => {
    const savedEnv = { AUTH_BYPASS: env.AUTH_BYPASS };
    Object.assign(env, { AUTH_BYPASS: false });

    const uA = await createUser('st5-sync-a');
    const uB = await createUser('st5-sync-b');
    const uF = await createUser('st5-sync-f');
    const uC = await createUser('st5-sync-c-nonfriend');
    await befriendUsers(uA.id, uB.id);
    await befriendUsers(uA.id, uF.id);
    await befriendUsers(uB.id, uC.id); // C is friend of B, NOT friend of A.

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const c = await openAuthedSocket(port, uid);
      clients.push(c);
      return c;
    };

    try {
      const clientA = await open(uA.id);
      const clientB = await open(uB.id);
      await open(uF.id); // F must be online to receive liveOutgoing invite.
      const clientC = await open(uC.id);

      const roomA = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      const roomB = unwrapSocketOk(await emitSocketAck<RoomView>(clientB, ROOM_EVENTS.CREATE, {}));
      const roomC = unwrapSocketOk(await emitSocketAck<RoomView>(clientC, ROOM_EVENTS.CREATE, {}));

      // Historical non-PENDING invites for A (must be excluded from sync).
      const declinedOut = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: roomA.roomCode,
          inviteeId: uB.id,
        }),
      ).invite;
      unwrapSocketOk(await emitSocketAck(clientB, INVITE_EVENTS.DECLINE, { inviteId: declinedOut.id }));

      const declinedIn = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientB, INVITE_EVENTS.SEND, {
          roomCode: roomB.roomCode,
          inviteeId: uA.id,
        }),
      ).invite;
      unwrapSocketOk(await emitSocketAck(clientA, INVITE_EVENTS.DECLINE, { inviteId: declinedIn.id }));

      // Live PENDING invites of A: one incoming from B, one outgoing to F.
      const liveIncoming = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientB, INVITE_EVENTS.SEND, {
          roomCode: roomB.roomCode,
          inviteeId: uA.id,
        }),
      ).invite;
      const liveOutgoing = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: roomA.roomCode,
          inviteeId: uF.id,
        }),
      ).invite;

      // Overdue PENDING row in DB for A (must be excluded by expiresAt > now).
      const gameBRow = await prisma.game.findUniqueOrThrow({ where: { roomCode: roomB.roomCode } });
      const expiredPendingA = await prisma.battleInvite.create({
        data: {
          initiatorId: uF.id,
          inviteeId: uA.id,
          gameId: gameBRow.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() - 5_000),
        },
      });

      // Foreign invites not involving A: B->C and C->B (C is a non-friend of A).
      const invBtoC = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientB, INVITE_EVENTS.SEND, {
          roomCode: roomB.roomCode,
          inviteeId: uC.id,
        }),
      ).invite;
      const invCtoB = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientC, INVITE_EVENTS.SEND, {
          roomCode: roomC.roomCode,
          inviteeId: uB.id,
        }),
      ).invite;

      const cPushes: unknown[] = [];
      clientC.on(INVITE_EVENTS.NEW, (p) => cPushes.push(p));
      clientC.on(INVITE_EVENTS.UPDATED, (p) => cPushes.push(p));

      // A's sync snapshot matches protocol schema, has no private fields and returns exactly A's two live rows.
      const syncAck = await emitSocketAck<unknown>(clientA, INVITE_EVENTS.SYNC, {});
      const data = battleInviteSyncResultSchema.parse(unwrapSocketOk(syncAck));
      expect(data.incoming).toEqual([liveIncoming]);
      expect(data.outgoing).toEqual([liveOutgoing]);
      expectNoPrivateFriendFields(data, 'inviteSyncResult');
      const rawSync = JSON.stringify(data);
      expect(rawSync).not.toContain('email');
      expect(rawSync).not.toContain('presenceMode');
      expect(rawSync).not.toContain('passwordHash');
      expect(rawSync).not.toContain('emailVerified');

      const returnedIds = [...data.incoming, ...data.outgoing].map((i) => i.id);
      for (const excludedId of [declinedOut.id, declinedIn.id, expiredPendingA.id, invBtoC.id, invCtoB.id]) {
        expect(returnedIds).not.toContain(excludedId);
      }

      // Spoofed userId key on invite:sync is rejected with VALIDATION_ERROR over real socket.
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SYNC, { userId: uC.id }),
        ERROR_CODES.VALIDATION_ERROR,
      );

      // C's own sync snapshot only contains C's invites and never A's or F's.
      const cSyncRaw = await emitSocketAck<unknown>(clientC, INVITE_EVENTS.SYNC, {});
      const cData = battleInviteSyncResultSchema.parse(unwrapSocketOk(cSyncRaw));
      expect(cData.incoming.map((i) => i.id)).toEqual([invBtoC.id]);
      expect(cData.outgoing.map((i) => i.id)).toEqual([invCtoB.id]);
      expectNoPrivateFriendFields(cData, 'inviteSyncC');

      // C's socket push stream only ever contained invites where C is a party (no A/F private invites).
      await sleepMs(80);
      for (const payload of cPushes) {
        const { invite } = battleInviteEventPayloadSchema.parse(payload);
        expect([invite.initiator.userId, invite.invitee.userId]).toContain(uC.id);
      }
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await sleepMs(50);
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('updates user stats, matches and ratings exactly once across sequential and concurrent finish/surrender retries on PostgreSQL', async () => {
    const liveData = makeLiveMatchData();
    const userA = await createUser('once-a');
    const userB = await createUser('once-b');

    // Game 1: shot finish -> sequential repeat without liveData, concurrent finish+surrender with same winner, conflicting surrender.
    const g1 = await createInProgressStage5Game('once-g1', userA.id, userB.id);
    await finishGame(g1.id, userA.id, liveData);
    await finishGame(g1.id, userA.id);
    const sameWinnerResults1 = await Promise.all([
      finishGame(g1.id, userA.id, liveData),
      finishGame(g1.id, userA.id, liveData),
      surrenderGame(g1.id, userB.id, liveData),
    ]);
    for (const result of sameWinnerResults1) {
      expect(result.winnerId).toBe(userA.id);
    }
    await expect(surrenderGame(g1.id, userA.id, liveData)).rejects.toMatchObject({ statusCode: 409 });

    let persistedA = await prisma.user.findUniqueOrThrow({ where: { id: userA.id } });
    let persistedB = await prisma.user.findUniqueOrThrow({ where: { id: userB.id } });
    expect({ wins: persistedA.wins, losses: persistedA.losses }).toEqual({ wins: 1, losses: 0 });
    expect({ wins: persistedB.wins, losses: persistedB.losses }).toEqual({ wins: 0, losses: 1 });
    expect(await prisma.match.count({ where: { gameId: g1.id } })).toBe(1);
    expect(await prisma.ratingChange.count()).toBe(2);

    // Game 2: surrender -> repeat without liveData (room removed shape), concurrent repeat + finish, conflicting finish.
    const g2 = await createInProgressStage5Game('once-g2', userA.id, userB.id);
    await surrenderGame(g2.id, userB.id, liveData);
    await surrenderGame(g2.id, userB.id);
    await Promise.all([surrenderGame(g2.id, userB.id), surrenderGame(g2.id, userB.id), finishGame(g2.id, userA.id)]);
    await expect(finishGame(g2.id, userB.id, liveData)).rejects.toMatchObject({ statusCode: 409 });

    persistedA = await prisma.user.findUniqueOrThrow({ where: { id: userA.id } });
    persistedB = await prisma.user.findUniqueOrThrow({ where: { id: userB.id } });
    expect({ wins: persistedA.wins, losses: persistedA.losses }).toEqual({ wins: 2, losses: 0 });
    expect({ wins: persistedB.wins, losses: persistedB.losses }).toEqual({ wins: 0, losses: 2 });
    expect(await prisma.match.count()).toBe(2);
    expect(await prisma.match.count({ where: { status: 'FORFEITED' } })).toBe(1);
    expect(await prisma.ratingChange.count()).toBe(4);

    // Game 3: burst of 8 concurrent finishes by the same winner on the same game.
    const g3 = await createInProgressStage5Game('once-g3', userB.id, userA.id);
    const burst = await Promise.all(Array.from({ length: 8 }, () => finishGame(g3.id, userB.id, liveData)));
    for (const result of burst) {
      expect(result.status).toBe('FINISHED');
      expect(result.winnerId).toBe(userB.id);
    }
    persistedA = await prisma.user.findUniqueOrThrow({ where: { id: userA.id } });
    persistedB = await prisma.user.findUniqueOrThrow({ where: { id: userB.id } });
    expect({ wins: persistedA.wins, losses: persistedA.losses }).toEqual({ wins: 2, losses: 1 });
    expect({ wins: persistedB.wins, losses: persistedB.losses }).toEqual({ wins: 1, losses: 2 });

    // Game 4: conflicting race finishGame(winner A) vs surrenderGame(loser A -> winner B) must apply exactly one outcome.
    const g4 = await createInProgressStage5Game('once-g4', userA.id, userB.id);
    const race = await Promise.allSettled([
      finishGame(g4.id, userA.id, liveData),
      surrenderGame(g4.id, userA.id, liveData),
    ]);
    const fulfilled = race.filter((entry) => entry.status === 'fulfilled');
    const rejected = race.filter((entry) => entry.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toMatchObject({ statusCode: 409 });

    const allUsers = await prisma.user.findMany({ where: { id: { in: [userA.id, userB.id] } } });
    expect(allUsers.reduce((sum, u) => sum + u.wins, 0)).toBe(4);
    expect(allUsers.reduce((sum, u) => sum + u.losses, 0)).toBe(4);
    expect(await prisma.match.count()).toBe(4);
    expect(await prisma.match.count({ where: { gameId: g4.id } })).toBe(1);
    expect(await prisma.matchParticipant.count()).toBe(8);
    expect(await prisma.ratingChange.count()).toBe(8);

    const ratingChanges = await prisma.ratingChange.findMany();
    expect(ratingChanges.reduce((sum, change) => sum + change.delta, 0)).toBe(0);
    const ratingStates = await prisma.ratingState.findMany();
    expect(ratingStates.reduce((sum, state) => sum + state.rating, 0)).toBe(2000);

    for (const u of allUsers) {
      const winRows = await prisma.matchParticipant.count({ where: { userId: u.id, result: 'WIN' } });
      const lossRows = await prisma.matchParticipant.count({ where: { userId: u.id, result: 'LOSS' } });
      expect(u.wins).toBe(winRows);
      expect(u.losses).toBe(lossRows);
    }

    const extendedA = await getExtendedStats(userA.id);
    expect(extendedA.matches).toBe(4);
    expect(extendedA.wins + extendedA.losses).toBe(4);
    expect(extendedA.wins).toBe(allUsers.find((u) => u.id === userA.id)!.wins);

    const reconciliation = await runBackfillReconciliation(createPrismaReconciliationSource(prisma), { batchSize: 10 });
    expect(reconciliation.ok, JSON.stringify(reconciliation.invariants)).toBe(true);
  }, 60_000);

  it('applies stats and rating once on concurrent and repeated socket surrender after room removal from memory', async () => {
    const savedAuthBypass = env.AUTH_BYPASS;
    Object.assign(env, { AUTH_BYPASS: false });

    const userA = await createUser('sock-once-a');
    const userB = await createUser('sock-once-b');

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];

    try {
      const clientA = await openAuthedSocket(port, userA.id);
      const clientB = await openAuthedSocket(port, userB.id);
      clients.push(clientA, clientB);

      const room = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      const roomCode = room.roomCode;
      unwrapSocketOk(await emitSocketAck<RoomView>(clientB, ROOM_EVENTS.JOIN, { roomCode }));
      const placed = await progressRoomToInProgress(roomCode, clientA, clientB);
      expect(placed.status).toBe('IN_PROGRESS');

      const concurrentAcks = await Promise.all([
        emitSocketAck<RoomView>(clientB, ROOM_EVENTS.SURRENDER, { roomCode }),
        emitSocketAck<RoomView>(clientB, ROOM_EVENTS.SURRENDER, { roomCode }),
      ]);
      expect(concurrentAcks.some((ack) => ack.success)).toBe(true);
      for (const ack of concurrentAcks) {
        if (ack.success) {
          expect(ack.data?.status).toBe('FORFEITED');
          expect(ack.data?.winnerId).toBe(userA.id);
        }
      }

      // Room is removed from RoomService memory: sequential retries go through getGameByRoomCode + surrenderGame without liveData.
      const retryAfterRemoval = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB, ROOM_EVENTS.SURRENDER, { roomCode }),
      );
      expect(retryAfterRemoval.status).toBe('FORFEITED');
      expect(retryAfterRemoval.winnerId).toBe(userA.id);

      await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.SURRENDER, { roomCode });

      const persistedA = await prisma.user.findUniqueOrThrow({ where: { id: userA.id } });
      const persistedB = await prisma.user.findUniqueOrThrow({ where: { id: userB.id } });
      expect({ wins: persistedA.wins, losses: persistedA.losses }).toEqual({ wins: 1, losses: 0 });
      expect({ wins: persistedB.wins, losses: persistedB.losses }).toEqual({ wins: 0, losses: 1 });

      expect(await prisma.game.count()).toBe(1);
      expect(await prisma.match.count()).toBe(1);
      expect(await prisma.matchParticipant.count()).toBe(2);
      expect(await prisma.ratingChange.count()).toBe(2);
      const matchRow = await prisma.match.findFirstOrThrow({ include: { participants: true } });
      expect(matchRow.status).toBe('FORFEITED');
      expect(matchRow.source).toBe('LIVE');
      expect(matchRow.participants.find((p) => p.userId === userA.id)?.result).toBe('WIN');
      expect(matchRow.participants.find((p) => p.userId === userB.id)?.result).toBe('LOSS');

      const statsA = await getExtendedStats(userA.id);
      const statsB = await getExtendedStats(userB.id);
      expect({ matches: statsA.matches, wins: statsA.wins, losses: statsA.losses }).toEqual({
        matches: 1,
        wins: 1,
        losses: 0,
      });
      expect({ matches: statsB.matches, wins: statsB.wins, losses: statsB.losses }).toEqual({
        matches: 1,
        wins: 0,
        losses: 1,
      });
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await server.stop();
      Object.assign(env, { AUTH_BYPASS: savedAuthBypass });
    }
  }, 60_000);

  it('enforces history list/detail access rights, 401/403/404 and surviving-fleet privacy over real HTTP on PostgreSQL', async () => {
    const savedAuthBypass = env.AUTH_BYPASS;
    Object.assign(env, { AUTH_BYPASS: false });

    const userA = await createUser('acc-a');
    const userB = await createUser('acc-b');
    const userC = await createUser('acc-c');
    const userD = await createUser('acc-d');
    const unverified = await prisma.user.create({
      data: { email: 'acc-unverified@example.com', passwordHash: 'hash', displayName: 'acc-unverified' },
    });

    const gameAB = await createInProgressStage5Game('acc-game-ab', userA.id, userB.id);
    await surrenderGame(gameAB.id, userB.id, makeStage5PartialFleetLiveData());
    const matchAB = await prisma.match.findUniqueOrThrow({ where: { gameId: gameAB.id } });

    const gameCD = await createInProgressStage5Game('acc-game-cd', userC.id, userD.id);
    await finishGame(gameCD.id, userC.id, makeLiveMatchData());
    const matchCD = await prisma.match.findUniqueOrThrow({ where: { gameId: gameCD.id } });

    const server = createServerInstance();
    const port = await server.start(0);

    const httpApi = async (path: string, options: { userId?: string; rawToken?: string } = {}) => {
      const headers: Record<string, string> = {};
      if (options.rawToken !== undefined) {
        headers.Authorization = `Bearer ${options.rawToken}`;
      } else if (options.userId !== undefined) {
        headers.Authorization = `Bearer ${signSocketToken(options.userId)}`;
      }
      const res = await fetch(`http://127.0.0.1:${port}/api/v1${path}`, { headers });
      const text = await res.text();
      return {
        status: res.status,
        cacheControl: res.headers.get('cache-control'),
        body: (text.length > 0 ? JSON.parse(text) : null) as unknown,
      };
    };

    try {
      // List isolation: C and D never see A-B match even when it exists in DB and filters mention A.
      const listC = await httpApi('/matches?page=1&limit=50', { userId: userC.id });
      expect(listC.status).toBe(200);
      expect(listC.cacheControl).toContain('no-store');
      expect((listC.body as ApiEnvelope<Stage5MatchHistory>).data?.items.map((i) => i.id)).toEqual([matchCD.id]);
      expect((listC.body as ApiEnvelope<Stage5MatchHistory>).data?.pagination).toEqual({
        page: 1,
        limit: 50,
        total: 1,
        totalPages: 1,
      });

      const listD = await httpApi('/matches?page=1&limit=50', { userId: userD.id });
      expect((listD.body as ApiEnvelope<Stage5MatchHistory>).data?.items.map((i) => i.id)).toEqual([matchCD.id]);

      const listCFilteredByA = await httpApi(`/matches?opponent=${encodeURIComponent('it-acc-a')}&result=loss`, {
        userId: userC.id,
      });
      expect((listCFilteredByA.body as ApiEnvelope<Stage5MatchHistory>).data).toEqual({
        items: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });

      const listA = await httpApi('/matches', { userId: userA.id });
      expect((listA.body as ApiEnvelope<Stage5MatchHistory>).data?.items.map((i) => i.id)).toEqual([matchAB.id]);
      const listB = await httpApi('/matches', { userId: userB.id });
      expect((listB.body as ApiEnvelope<Stage5MatchHistory>).data?.items.map((i) => i.id)).toEqual([matchAB.id]);

      // Detail perspective for B (player 2, loser): own board full, opponent board has no surviving ship silhouettes.
      const detailBRes = await httpApi(`/matches/${matchAB.id}`, { userId: userB.id });
      expect(detailBRes.status).toBe(200);
      expect(detailBRes.cacheControl).toContain('no-store');
      const detailB = (detailBRes.body as ApiEnvelope<Stage5MatchDetail>).data!;
      expect(detailB.you.userId).toBe(userB.id);
      expect(detailB.opponent.userId).toBe(userA.id);
      expect(detailB.boards.own?.cells).toHaveLength(100);
      expect(detailB.boards.own?.ships).toHaveLength(10);
      expect(detailB.boards.own?.ships.filter((s) => s.sunk).map((s) => s.id)).toEqual([0]);

      const opponentBoardForB = detailB.boards.opponent!;
      expect(opponentBoardForB).not.toBeNull();
      expect(opponentBoardForB.ships).toEqual([]);
      const { safeMissCells } = getStage5TargetCoordinates();
      const expectedRevealedForB = [
        { x: 0, y: 0, state: 'hit' },
        { x: safeMissCells[1]!.x, y: safeMissCells[1]!.y, state: 'miss' },
        { x: safeMissCells[2]!.x, y: safeMissCells[2]!.y, state: 'miss' },
      ];
      expect(
        opponentBoardForB.cells
          .map((c) => ({ x: c.x, y: c.y, state: c.state }))
          .toSorted((a, b) => coordKey(a).localeCompare(coordKey(b))),
      ).toEqual(expectedRevealedForB.toSorted((a, b) => coordKey(a).localeCompare(coordKey(b))));
      for (const untouchedShip9Cell of [
        { x: 1, y: 0 },
        { x: 2, y: 0 },
        { x: 3, y: 0 },
      ]) {
        expect(opponentBoardForB.cells.some((c) => c.x === untouchedShip9Cell.x && c.y === untouchedShip9Cell.y)).toBe(
          false,
        );
      }

      // Detail perspective for A (player 1, winner): only B's single sunk ship in ships, only sunk+miss revealed cells.
      const detailARes = await httpApi(`/matches/${matchAB.id}`, { userId: userA.id });
      expect(detailARes.status).toBe(200);
      const detailA = (detailARes.body as ApiEnvelope<Stage5MatchDetail>).data!;
      expect(detailA.you.userId).toBe(userA.id);
      expect(detailA.boards.own?.ships).toHaveLength(10);
      expect(detailA.boards.own?.ships.every((s) => !s.sunk)).toBe(true);
      const opponentBoardForA = detailA.boards.opponent!;
      expect(opponentBoardForA.ships).toHaveLength(1);
      expect(opponentBoardForA.ships[0]).toMatchObject({ id: 0, size: 1, sunk: true });
      expect(opponentBoardForA.cells).toHaveLength(2);
      expect(opponentBoardForA.cells.every((c) => c.state !== 'empty')).toBe(true);

      // Non-participant 404 is byte-identical in body to nonexistent match id, with no-store.
      const nonexistentId = '11111111-1111-4111-8111-111111111111';
      const missingByC = await httpApi(`/matches/${nonexistentId}`, { userId: userC.id });
      expect(missingByC.status).toBe(404);
      expect(missingByC.cacheControl).toContain('no-store');
      for (const outsiderId of [userC.id, userD.id]) {
        const foreignDetail = await httpApi(`/matches/${matchAB.id}`, { userId: outsiderId });
        expect(foreignDetail.status).toBe(404);
        expect(foreignDetail.cacheControl).toContain('no-store');
        expect(foreignDetail.body).toEqual(missingByC.body);
        expect(foreignDetail.body).toMatchObject({ success: false, status: 404, code: ERROR_CODES.NOT_FOUND });
      }

      // 401 without token / invalid token and 403 for unverified email on both list and detail.
      for (const path of ['/matches', `/matches/${matchAB.id}`]) {
        for (const options of [{}, { rawToken: 'garbage.invalid.token' }]) {
          const unauth = await httpApi(path, options);
          expect(unauth.status).toBe(401);
          expect(unauth.cacheControl).toContain('no-store');
          expect(unauth.body).toMatchObject({ success: false, status: 401, code: ERROR_CODES.UNAUTHORIZED });
        }
        const unverifiedRes = await httpApi(path, { userId: unverified.id });
        expect(unverifiedRes.status).toBe(403);
        expect(unverifiedRes.cacheControl).toContain('no-store');
        expect(unverifiedRes.body).toMatchObject({ success: false, status: 403, code: 'EMAIL_NOT_VERIFIED' });
      }
    } finally {
      await server.stop();
      Object.assign(env, { AUTH_BYPASS: savedAuthBypass });
    }
  }, 60_000);
});
