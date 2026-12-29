import type { BrowserContext, Route } from '@playwright/test';
import type {
  BattleInviteView,
  ErrorCode,
  FieldView,
  FriendRequestEventPayload,
  GameStateView,
  LeaveRoomResult,
  PlacementShipPayload,
  PlayerGameView,
  RoomPlayerView,
  RoomStatus,
  RoomView,
  ShotResult,
  SocketAck,
} from '@seabattle/game-protocol';
import type { Socket as ServerSocket } from 'socket.io';
import type { Socket as ClientSocket } from 'socket.io-client';

import {
  ERROR_CODES,
  FRIENDS_EVENTS,
  GAME_EVENTS,
  INVITE_EVENTS,
  ROOM_EVENTS,
  roomCodeSchema,
  userRoom,
} from '@seabattle/game-protocol';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { io as createClientIo } from 'socket.io-client';

import { createFieldView, createPlayerGameView } from '../src/test/onlineLobbyTestUtils';

type PresenceMode = 'AUTO' | 'INVISIBLE';
export type FriendRequestView = FriendRequestEventPayload['request'];

export interface FriendView {
  userId: string;
  displayName: string;
  online: boolean;
}

export interface FriendsOverviewPayload {
  friends: FriendView[];
  incoming: FriendRequestView[];
  outgoing: FriendRequestView[];
}

export interface AcceptanceUser {
  id: string;
  token: string;
  displayName: string;
  email: string;
}

export const ACCEPTANCE_USERS: Record<'A' | 'B' | 'C' | 'D', AcceptanceUser> = {
  A: {
    id: 'acc-user-a',
    token: 'acc-token-a',
    displayName: 'Моряк_Алекс',
    email: 'alex.sea@example.test',
  },
  B: {
    id: 'acc-user-b',
    token: 'acc-token-b',
    displayName: 'Капитан_Борис',
    email: 'boris.ship@example.test',
  },
  C: {
    id: 'acc-user-c',
    token: 'acc-token-c',
    displayName: 'Штурман_Вера',
    email: 'vera.course@example.test',
  },
  D: {
    id: 'acc-user-d',
    token: 'acc-token-d',
    displayName: 'Радист_Глеб',
    email: 'gleb.radio@example.test',
  },
};

export interface DeliveredEvent {
  recipientUserId: string;
  socketId: string;
  event: string;
  payload: unknown;
  at: number;
}

export interface RawClientHandle {
  client: ClientSocket;
  emitAck: <T>(event: string, payload?: unknown) => Promise<SocketAck<T>>;
  close: () => void;
}

export interface FriendsAcceptanceServerOptions {
  port?: number;
  inviteTtlMs?: number;
  presenceGraceMs?: number;
  placementTimeoutMs?: number;
  inviteSendRateLimitMax?: number;
  invitePairSendRateLimitMax?: number;
  friendRequestRateLimitMax?: number;
}

export interface FriendsAcceptanceServerHandle {
  port: number;
  wsUrl: string;
  close: () => Promise<void>;
  reset: () => void;
  routeHttp: (context: BrowserContext) => Promise<void>;
  getUser: (userId: string) => {
    id: string;
    email: string;
    displayName: string;
    emailVerified: true;
    presenceMode: PresenceMode;
  };
  addUser: (spec: { id: string; displayName: string; email?: string; token?: string; online?: boolean }) => void;
  setOnlineOverride: (userId: string, online: boolean | null) => void;
  makeFriends: (aId: string, bId: string) => void;
  areFriends: (aId: string, bId: string) => boolean;
  getFriendIds: (userId: string) => string[];
  seedFriendRequest: (senderId: string, receiverId: string) => FriendRequestView;
  getInvite: (inviteId: string) => BattleInviteView | undefined;
  getInvites: () => BattleInviteView[];
  getRoom: (roomCode: string) => RoomView | undefined;
  getActiveRoomForUser: (userId: string) => RoomView | undefined;
  createRoomForUser: (userId: string) => SocketAck<RoomView>;
  sendInviteForUser: (
    initiatorId: string,
    roomCode: string,
    inviteeId: string,
  ) => SocketAck<{ invite: BattleInviteView }>;
  cancelInviteOnServer: (inviteId: string) => void;
  setInviteTtlMs: (ms: number) => void;
  getSocketCount: (userId: string) => number;
  getFriendsGetCount: (userId: string) => number;
  getDeliveredEvents: (userId?: string) => DeliveredEvent[];
  clearDeliveredEvents: () => void;
  dropUserConnections: (userId: string) => void;
  connectRawUser: (userId: string) => Promise<RawClientHandle>;
}

interface StoredUser {
  id: string;
  token: string;
  email: string;
  displayName: string;
  emailVerified: true;
  presenceMode: PresenceMode;
}

interface RoomState {
  roomCode: string;
  status: RoomStatus;
  players: RoomPlayerView[];
  readyPlayerIds: Set<string>;
  placement: { deadline: string; readyPlayerIds: string[] } | null;
  startedAt: string | null;
  expiresAt: string;
  game: GameStateView | null;
  placementTimer: NodeJS.Timeout | null;
}

interface PresenceEntry {
  socketIds: Set<string>;
  graceTimer: NodeJS.Timeout | null;
  visibleOnline: boolean;
  mode: PresenceMode;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

const JSON_HEADERS = {
  ...CORS_HEADERS,
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 10 * 60_000;

function createRoomCode(sequence: number): string {
  let value = sequence;
  const chars: string[] = [];
  for (let index = 0; index < 8; index += 1) {
    chars.push(ROOM_CODE_ALPHABET[value % ROOM_CODE_ALPHABET.length]);
    value = Math.floor(value / ROOM_CODE_ALPHABET.length);
  }
  return chars.toReversed().join('');
}

function toUserRef(user: StoredUser): { userId: string; displayName: string } {
  return { userId: user.id, displayName: user.displayName };
}

function toRoomView(room: RoomState): RoomView {
  return {
    roomCode: room.roomCode,
    status: room.status,
    players: room.players.map((player) => ({
      id: player.id,
      displayName: player.displayName,
      ready: room.readyPlayerIds.has(player.id),
      connected: player.connected,
    })),
    winnerId: room.game?.winnerId ?? null,
    startedAt: room.startedAt,
    finishedAt: null,
    expiresAt: room.expiresAt,
    game: room.game === null ? null : { ...room.game, players: room.game.players.map((p) => ({ ...p })) },
    placement:
      room.placement === null
        ? null
        : { deadline: room.placement.deadline, readyPlayerIds: [...room.placement.readyPlayerIds] },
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

function fail<T>(code: ErrorCode, message: string): SocketAck<T> {
  return { success: false, code, message };
}

function hasUserSocketInRoom(io: Server, userId: string, roomCode: string, excludeSocketId: string): boolean {
  const ids = io.sockets.adapter.rooms.get(roomCode);
  if (ids === undefined) {
    return false;
  }
  for (const socketId of ids) {
    if (socketId !== excludeSocketId) {
      const other = io.sockets.sockets.get(socketId);
      if (other !== undefined && other.data.userId === userId && !other.disconnected) {
        return true;
      }
    }
  }
  return false;
}

export function createDefaultPlacementShips(): PlacementShipPayload[] {
  return Array.from({ length: 10 }, (_unused, id) => ({
    id,
    x: (id % 5) * 2,
    y: Math.floor(id / 5) * 4,
    orientation: 'horizontal',
  }));
}

function createWindowLimiter(max: number, windowMs = 60_000): { check: (key: string) => boolean; clear: () => void } {
  const store = new Map<string, { count: number; resetAt: number }>();

  return {
    check: (key) => {
      const now = Date.now();
      const entry = store.get(key);
      if (entry === undefined || entry.resetAt <= now) {
        store.set(key, { count: 1, resetAt: now + windowMs });
        return true;
      }
      entry.count += 1;
      return entry.count <= max;
    },
    clear: () => {
      store.clear();
    },
  };
}

export async function seedAcceptanceContext(
  handle: FriendsAcceptanceServerHandle,
  context: BrowserContext,
  user: AcceptanceUser,
  options: { theme?: 'light' | 'dark' } = {},
): Promise<void> {
  await context.addInitScript(
    ({ tokensKey, tokens, wsUrl, theme }) => {
      window.seabattleWsUrl = wsUrl;
      if (theme !== undefined) {
        window.localStorage.setItem('mb-theme', theme);
      }
      if (window.sessionStorage.getItem('seabattle.e2e.tokens-seeded') === '1') {
        return;
      }
      window.sessionStorage.setItem('seabattle.e2e.tokens-seeded', '1');
      window.localStorage.setItem(tokensKey, JSON.stringify(tokens));
    },
    {
      tokensKey: 'seabattle.auth.tokens',
      tokens: { accessToken: user.token, refreshToken: `refresh-${user.id}` },
      wsUrl: handle.wsUrl,
      theme: options.theme,
    },
  );

  await handle.routeHttp(context);
}

export async function startFriendsAcceptanceServer(
  options: FriendsAcceptanceServerOptions,
): Promise<FriendsAcceptanceServerHandle> {
  const defaultInviteTtlMs = options.inviteTtlMs ?? 30_000;
  const defaultGraceMs = options.presenceGraceMs ?? 800;
  const placementTimeoutMs = options.placementTimeoutMs ?? 60_000;

  let inviteTtlMs = defaultInviteTtlMs;
  let closed = false;
  let closePromise: Promise<void> | null = null;

  const users = new Map<string, StoredUser>();
  const tokenToUserId = new Map<string, string>();
  const friendships = new Map<string, Set<string>>();
  const requests = new Map<string, FriendRequestView>();
  const rooms = new Map<string, RoomState>();
  const gameViewsByRoom = new Map<string, Map<string, PlayerGameView>>();
  const invites = new Map<string, BattleInviteView>();
  const onlineOverrides = new Map<string, boolean>();
  const presenceEntries = new Map<string, PresenceEntry>();
  const timers = new Set<NodeJS.Timeout>();
  const expiryTimers = new Map<string, NodeJS.Timeout>();
  const rawClients = new Set<ClientSocket>();
  const deliveredEvents: DeliveredEvent[] = [];
  const friendsGetCounts = new Map<string, number>();

  const inviteSendLimiter = createWindowLimiter(options.inviteSendRateLimitMax ?? 10);
  const invitePairLimiter = createWindowLimiter(options.invitePairSendRateLimitMax ?? 5);
  const inviteActionLimiter = createWindowLimiter(30);
  const inviteSyncLimiter = createWindowLimiter(30);
  const friendRequestLimiter = createWindowLimiter(options.friendRequestRateLimitMax ?? 10);

  let roomSequence = 0;
  let inviteSequence = 0;
  let requestSequence = 0;
  let friendshipSequence = 0;
  let clockMs = Date.UTC(2026, 11, 29, 12, 0, 0);

  const nextIso = (): string => {
    clockMs += 1;
    return new Date(clockMs).toISOString();
  };

  const setTrackedTimeout = (fn: () => void, ms: number): NodeJS.Timeout => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (!closed) {
        fn();
      }
    }, ms);
    timer.unref?.();
    timers.add(timer);
    return timer;
  };

  const clearTrackedTimeout = (timer: NodeJS.Timeout | null): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timers.delete(timer);
    }
  };

  const clearAllTimers = (): void => {
    for (const timer of timers) {
      clearTimeout(timer);
    }
    timers.clear();
    expiryTimers.clear();
  };

  const addUserRecord = (user: StoredUser): void => {
    users.set(user.id, user);
    tokenToUserId.set(user.token, user.id);
    if (!friendships.has(user.id)) {
      friendships.set(user.id, new Set());
    }
  };

  const seedDefaultUsers = (): void => {
    for (const user of Object.values(ACCEPTANCE_USERS)) {
      addUserRecord({
        id: user.id,
        token: user.token,
        email: user.email,
        displayName: user.displayName,
        emailVerified: true,
        presenceMode: 'AUTO',
      });
    }
  };

  seedDefaultUsers();

  const httpServer = createServer();
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  const recordAndEmitSocket = (socket: ServerSocket, event: string, payload: unknown): void => {
    if (closed || socket.disconnected) {
      return;
    }
    socket.emit(event, payload);
    deliveredEvents.push({
      recipientUserId: socket.data.userId as string,
      socketId: socket.id,
      event,
      payload,
      at: Date.now(),
    });
  };

  const emitToUser = (targetUserId: string, event: string, payload: unknown): void => {
    const roomIds = io.sockets.adapter.rooms.get(userRoom(targetUserId));
    if (roomIds === undefined) {
      return;
    }
    for (const socketId of roomIds) {
      const target = io.sockets.sockets.get(socketId);
      if (target !== undefined) {
        recordAndEmitSocket(target, event, payload);
      }
    }
  };

  const emitToRoom = (roomCode: string, event: string, payload: unknown): void => {
    const roomIds = io.sockets.adapter.rooms.get(roomCode);
    if (roomIds === undefined) {
      return;
    }
    for (const socketId of roomIds) {
      const target = io.sockets.sockets.get(socketId);
      if (target !== undefined) {
        recordAndEmitSocket(target, event, payload);
      }
    }
  };

  const areFriends = (aId: string, bId: string): boolean => friendships.get(aId)?.has(bId) ?? false;

  const isPresent = (userId: string): boolean => {
    const entry = presenceEntries.get(userId);
    if (entry === undefined) {
      return false;
    }
    return entry.socketIds.size > 0 || entry.graceTimer !== null;
  };

  const isVisibleOnline = (userId: string): boolean => {
    const override = onlineOverrides.get(userId);
    if (override !== undefined) {
      return override;
    }
    const user = users.get(userId);
    if (user === undefined) {
      return false;
    }
    return user.presenceMode !== 'INVISIBLE' && isPresent(userId);
  };

  const applyVisibleState = (userId: string, entry: PresenceEntry): void => {
    const nextVisible = entry.mode !== 'INVISIBLE' && (entry.socketIds.size > 0 || entry.graceTimer !== null);
    if (nextVisible === entry.visibleOnline) {
      return;
    }
    entry.visibleOnline = nextVisible;
    const friendIds = friendships.get(userId);
    if (friendIds === undefined) {
      return;
    }
    for (const friendId of friendIds) {
      if (friendId !== userId) {
        emitToUser(friendId, FRIENDS_EVENTS.PRESENCE_UPDATED, { userId, online: nextVisible });
      }
    }
  };

  const presenceConnect = (userId: string, socketId: string): void => {
    const user = users.get(userId);
    if (user === undefined) {
      return;
    }
    const entry = presenceEntries.get(userId) ?? {
      socketIds: new Set<string>(),
      graceTimer: null,
      visibleOnline: false,
      mode: user.presenceMode,
    };
    clearTrackedTimeout(entry.graceTimer);
    entry.graceTimer = null;
    entry.mode = user.presenceMode;
    entry.socketIds.add(socketId);
    presenceEntries.set(userId, entry);
    applyVisibleState(userId, entry);
  };

  const presenceDisconnect = (userId: string, socketId: string): void => {
    const entry = presenceEntries.get(userId);
    if (entry === undefined || closed) {
      return;
    }
    entry.socketIds.delete(socketId);
    if (entry.socketIds.size > 0 || entry.graceTimer !== null) {
      return;
    }
    entry.graceTimer = setTrackedTimeout(() => {
      const current = presenceEntries.get(userId);
      if (current === undefined) {
        return;
      }
      current.graceTimer = null;
      applyVisibleState(userId, current);
      if (current.socketIds.size === 0) {
        presenceEntries.delete(userId);
      }
    }, defaultGraceMs);
  };

  const activeRoomForUser = (userId: string, excludeRoomCode?: string): RoomState | undefined => {
    for (const room of rooms.values()) {
      if (
        (room.status === 'PENDING' || room.status === 'IN_PROGRESS') &&
        room.roomCode !== excludeRoomCode &&
        room.players.some((player) => player.id === userId)
      ) {
        return room;
      }
    }
    return undefined;
  };

  const clearRoomTimers = (room: RoomState): void => {
    clearTrackedTimeout(room.placementTimer);
    room.placementTimer = null;
  };

  const emitRoomState = (room: RoomState): RoomView => {
    const view = toRoomView(room);
    emitToRoom(room.roomCode, ROOM_EVENTS.STATE, view);
    return view;
  };

  const startBattle = (roomCode: string): void => {
    const room = rooms.get(roomCode);
    if (room === undefined || room.status !== 'PENDING' || room.players.length < 2) {
      return;
    }

    clearRoomTimers(room);
    const nowIso = new Date().toISOString();
    const host = room.players[0];
    const game: GameStateView = {
      roomCode: room.roomCode,
      status: 'IN_PROGRESS',
      currentTurnUserId: host.id,
      turnDeadline: null,
      winnerId: null,
      message: `Ходит ${host.displayName}`,
      players: room.players.map((player) => ({
        id: player.id,
        displayName: player.displayName,
        kills: 0,
        misses: 0,
      })),
      pausedUserId: null,
      reconnectDeadline: null,
    };

    room.status = 'IN_PROGRESS';
    room.placement = null;
    room.startedAt = nowIso;
    room.game = game;

    const views = new Map<string, PlayerGameView>();
    for (const player of room.players) {
      views.set(
        player.id,
        createPlayerGameView({
          game: { ...game, players: game.players.map((p) => ({ ...p })) },
          ownField: createFieldView(),
          enemyField: createFieldView(),
        }),
      );
    }
    gameViewsByRoom.set(room.roomCode, views);

    emitRoomState(room);
    for (const player of room.players) {
      const playerView = views.get(player.id);
      if (playerView !== undefined) {
        emitToUser(player.id, GAME_EVENTS.STATE, playerView);
      }
    }
  };

  const buildPendingInvites = (userId: string): BattleInviteView[] => {
    const now = Date.now();
    return [...invites.values()]
      .filter(
        (invite) =>
          invite.status === 'PENDING' && invite.invitee.userId === userId && Date.parse(invite.expiresAt) > now,
      )
      .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  };

  const listPendingForSync = (userId: string) => {
    const now = Date.now();
    const live = [...invites.values()].filter(
      (invite) => invite.status === 'PENDING' && Date.parse(invite.expiresAt) > now,
    );
    const incoming = live
      .filter((invite) => invite.invitee.userId === userId)
      .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
      .slice(0, 100);
    const outgoing = live
      .filter((invite) => invite.initiator.userId === userId)
      .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
      .slice(0, 100);
    return { incoming, outgoing };
  };

  const transitionInvite = (
    invite: BattleInviteView,
    status: Exclude<BattleInviteView['status'], 'PENDING'>,
  ): BattleInviteView => {
    const updated: BattleInviteView = {
      ...invite,
      status,
      respondedAt: new Date().toISOString(),
      version: invite.version + 1,
    };
    invites.set(updated.id, updated);
    clearTrackedTimeout(expiryTimers.get(updated.id) ?? null);
    expiryTimers.delete(updated.id);
    return updated;
  };

  const emitInviteUpdatedToBoth = (invite: BattleInviteView): void => {
    for (const recipientId of new Set([invite.initiator.userId, invite.invitee.userId])) {
      emitToUser(recipientId, INVITE_EVENTS.UPDATED, { invite });
    }
  };

  const expireInviteByTimer = (inviteId: string): void => {
    expiryTimers.delete(inviteId);
    const invite = invites.get(inviteId);
    if (invite === undefined || invite.status !== 'PENDING' || closed) {
      return;
    }
    if (Date.parse(invite.expiresAt) > Date.now()) {
      scheduleExpiry(invite);
      return;
    }
    const expired = transitionInvite(invite, 'EXPIRED');
    emitInviteUpdatedToBoth(expired);
  };

  const scheduleExpiry = (invite: BattleInviteView): void => {
    clearTrackedTimeout(expiryTimers.get(invite.id) ?? null);
    const delay = Math.max(0, Date.parse(invite.expiresAt) - Date.now());
    expiryTimers.set(
      invite.id,
      setTrackedTimeout(() => expireInviteByTimer(invite.id), delay),
    );
  };

  const cancelPendingInvitesWhere = (predicate: (invite: BattleInviteView) => boolean): BattleInviteView[] => {
    const cancelled: BattleInviteView[] = [];
    for (const invite of invites.values()) {
      if (invite.status === 'PENDING' && predicate(invite)) {
        cancelled.push(transitionInvite(invite, 'CANCELLED'));
      }
    }
    return cancelled;
  };

  const performSendInvite = (
    initiatorId: string,
    roomCode: string,
    inviteeId: string,
  ): SocketAck<{ invite: BattleInviteView }> => {
    const { ack, pushNew } = sendInviteInternal(initiatorId, roomCode, inviteeId);
    if (ack.success && pushNew) {
      emitToUser(ack.data.invite.invitee.userId, INVITE_EVENTS.NEW, { invite: ack.data.invite });
    }
    return ack;
  };

  const createRoomInternal = (userId: string): SocketAck<RoomView> => {
    const user = users.get(userId);
    if (user === undefined) {
      return fail(ERROR_CODES.UNAUTHORIZED, 'Unauthorized');
    }
    if (activeRoomForUser(userId) !== undefined) {
      return fail(ERROR_CODES.CONFLICT, 'Player already has an active game');
    }
    roomSequence += 1;
    const code = createRoomCode(roomSequence + 1000);
    const room: RoomState = {
      roomCode: code,
      status: 'PENDING',
      players: [{ id: user.id, displayName: user.displayName, ready: false, connected: true }],
      readyPlayerIds: new Set(),
      placement: null,
      startedAt: null,
      expiresAt: new Date(Date.now() + ROOM_TTL_MS).toISOString(),
      game: null,
      placementTimer: null,
    };
    rooms.set(code, room);
    return { success: true, data: toRoomView(room) };
  };

  const sendInviteInternal = (
    initiatorId: string,
    roomCodeInput: string,
    inviteeId: string,
  ): { ack: SocketAck<{ invite: BattleInviteView }>; pushNew: boolean } => {
    if (!inviteSendLimiter.check(`invite-send:${initiatorId}`)) {
      return { ack: fail(ERROR_CODES.RATE_LIMITED, 'Too many requests'), pushNew: false };
    }

    const parsedCode = roomCodeSchema.safeParse(roomCodeInput);
    if (!parsedCode.success || typeof inviteeId !== 'string' || inviteeId.trim() === '') {
      return {
        ack: fail(ERROR_CODES.VALIDATION_ERROR, 'Invalid invite payload'),
        pushNew: false,
      };
    }
    const roomCode = parsedCode.data;

    if (inviteeId === initiatorId) {
      return {
        ack: fail(ERROR_CODES.FRIEND_SELF_REQUEST, 'You cannot invite yourself'),
        pushNew: false,
      };
    }

    const initiator = users.get(initiatorId);
    const invitee = users.get(inviteeId);
    if (initiator === undefined || invitee === undefined) {
      return { ack: fail(ERROR_CODES.USER_NOT_FOUND, 'User not found'), pushNew: false };
    }

    const room = rooms.get(roomCode);
    if (room === undefined) {
      return { ack: fail(ERROR_CODES.NOT_FOUND, 'Room not found'), pushNew: false };
    }
    if (room.players[0]?.id !== initiatorId) {
      return { ack: fail(ERROR_CODES.FORBIDDEN, 'Only the room host can send invites'), pushNew: false };
    }
    if (room.status !== 'PENDING' || Date.parse(room.expiresAt) <= Date.now()) {
      return {
        ack: fail(ERROR_CODES.INVITE_ROOM_UNAVAILABLE, 'Room is not accepting invites'),
        pushNew: false,
      };
    }
    if (room.players.length > 1) {
      return {
        ack: fail(ERROR_CODES.INVITE_ROOM_UNAVAILABLE, 'Room is full'),
        pushNew: false,
      };
    }
    if (!areFriends(initiatorId, inviteeId)) {
      return { ack: fail(ERROR_CODES.NOT_FRIENDS, 'You can only invite friends'), pushNew: false };
    }
    if (!isVisibleOnline(inviteeId)) {
      return { ack: fail(ERROR_CODES.FRIEND_OFFLINE, 'Friend is offline'), pushNew: false };
    }

    const now = Date.now();
    const existing = [...invites.values()].find(
      (invite) =>
        invite.initiator.userId === initiatorId &&
        invite.invitee.userId === inviteeId &&
        invite.status === 'PENDING' &&
        Date.parse(invite.expiresAt) > now,
    );
    if (existing !== undefined) {
      return { ack: { success: true, data: { invite: existing } }, pushNew: false };
    }

    if (!invitePairLimiter.check(`invite-pair-send:${initiatorId}:${inviteeId}`)) {
      return { ack: fail(ERROR_CODES.RATE_LIMITED, 'Too many requests'), pushNew: false };
    }

    inviteSequence += 1;
    const invite: BattleInviteView = {
      id: `invite-${inviteSequence}`,
      roomCode,
      initiator: toUserRef(initiator),
      invitee: toUserRef(invitee),
      status: 'PENDING',
      createdAt: nextIso(),
      expiresAt: new Date(Math.min(now + inviteTtlMs, Date.parse(room.expiresAt))).toISOString(),
      respondedAt: null,
      version: 0,
    };
    invites.set(invite.id, invite);
    scheduleExpiry(invite);
    return { ack: { success: true, data: { invite } }, pushNew: true };
  };

  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (typeof token !== 'string') {
      next(new Error('Unauthorized'));
      return;
    }
    const userId = tokenToUserId.get(token);
    if (userId === undefined) {
      next(new Error('Unauthorized'));
      return;
    }
    socket.data.userId = userId;
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    void socket.join(userRoom(userId));
    presenceConnect(userId, socket.id);

    const registerAckHandler = <T>(
      event: string,
      handler: (payload: unknown) => Promise<SocketAck<T>> | SocketAck<T>,
    ): void => {
      socket.on(event, (...args: unknown[]) => {
        const last = args[args.length - 1];
        const ackFn = typeof last === 'function' ? (last as (response: SocketAck<T>) => void) : undefined;
        const payload = typeof last === 'function' ? (args.length > 1 ? args[0] : undefined) : args[0];

        void Promise.resolve()
          .then(() => handler(payload))
          .then(
            (response) => {
              ackFn?.(response);
            },
            (error: unknown) => {
              ackFn?.(
                fail(ERROR_CODES.INTERNAL_ERROR, error instanceof Error ? error.message : 'Unexpected socket error'),
              );
            },
          );
      });
    };

    registerAckHandler<RoomView>(ROOM_EVENTS.CREATE, async (_payload) => {
      const created = createRoomInternal(userId);
      if (!created.success) {
        return created;
      }
      const room = rooms.get(created.data.roomCode);
      if (room === undefined) {
        return fail(ERROR_CODES.INTERNAL_ERROR, 'Room creation failed');
      }
      await socket.join(room.roomCode);
      const view = emitRoomState(room);
      return { success: true, data: view };
    });

    registerAckHandler<RoomView>(ROOM_EVENTS.JOIN, async (payload) => {
      const roomCode =
        typeof payload === 'object' && payload !== null ? (payload as { roomCode?: unknown }).roomCode : undefined;
      if (typeof roomCode !== 'string') {
        return fail(ERROR_CODES.VALIDATION_ERROR, 'Room code is required');
      }
      const room = rooms.get(roomCode.toUpperCase());
      if (room === undefined || room.status === 'FORFEITED' || room.status === 'FINISHED') {
        return fail(ERROR_CODES.NOT_FOUND, 'Room not found');
      }
      const alreadyInRoom = room.players.some((player) => player.id === userId);
      if (room.status !== 'PENDING') {
        return fail(ERROR_CODES.CONFLICT, 'Room is not accepting players');
      }
      if (!alreadyInRoom && room.players.length >= 2) {
        return fail(ERROR_CODES.CONFLICT, 'Room is full');
      }
      if (!alreadyInRoom && activeRoomForUser(userId, room.roomCode) !== undefined) {
        return fail(ERROR_CODES.CONFLICT, 'Player already has an active game');
      }
      if (!alreadyInRoom) {
        const user = users.get(userId);
        if (user !== undefined) {
          room.players = [
            ...room.players,
            { id: user.id, displayName: user.displayName, ready: false, connected: true },
          ];
        }
      }
      await socket.join(room.roomCode);
      const view = emitRoomState(room);
      return { success: true, data: view };
    });

    registerAckHandler<RoomView>(ROOM_EVENTS.READY, (payload) => {
      const body = payload as { roomCode?: string; ready?: boolean } | undefined;
      const room = body?.roomCode !== undefined ? rooms.get(body.roomCode.toUpperCase()) : undefined;
      if (room === undefined || !room.players.some((player) => player.id === userId)) {
        return fail(ERROR_CODES.NOT_FOUND, 'Room not found');
      }
      if (room.status !== 'PENDING' || room.placement !== null || typeof body?.ready !== 'boolean') {
        return fail(ERROR_CODES.CONFLICT, 'Game has already started');
      }
      if (body.ready) {
        room.readyPlayerIds.add(userId);
      } else {
        room.readyPlayerIds.delete(userId);
      }
      const view = emitRoomState(room);
      return { success: true, data: view };
    });

    registerAckHandler<RoomView>(ROOM_EVENTS.START, (payload) => {
      const roomCode = (payload as { roomCode?: string } | undefined)?.roomCode?.toUpperCase();
      const room = roomCode !== undefined ? rooms.get(roomCode) : undefined;
      if (room === undefined) {
        return fail(ERROR_CODES.NOT_FOUND, 'Room not found');
      }
      if (room.players[0]?.id !== userId) {
        return fail(ERROR_CODES.FORBIDDEN, 'Only the room host can start the game');
      }
      if (room.status !== 'PENDING' || room.placement !== null) {
        return fail(ERROR_CODES.CONFLICT, 'Game has already started');
      }
      if (room.players.length < 2) {
        return fail(ERROR_CODES.VALIDATION_ERROR, 'Game needs two players');
      }
      if (!room.players.every((player) => room.readyPlayerIds.has(player.id))) {
        return fail(ERROR_CODES.VALIDATION_ERROR, 'Both players must be ready');
      }
      room.placement = {
        deadline: new Date(Date.now() + placementTimeoutMs).toISOString(),
        readyPlayerIds: [],
      };
      room.placementTimer = setTrackedTimeout(() => startBattle(room.roomCode), placementTimeoutMs);
      const view = emitRoomState(room);
      return { success: true, data: view };
    });

    registerAckHandler<RoomView>(ROOM_EVENTS.PLACEMENT, (payload) => {
      const body = payload as { roomCode?: string; ships?: unknown[] } | undefined;
      const room = body?.roomCode !== undefined ? rooms.get(body.roomCode.toUpperCase()) : undefined;
      if (room === undefined || !room.players.some((player) => player.id === userId)) {
        return fail(ERROR_CODES.NOT_FOUND, 'Room not found');
      }
      if (room.status !== 'PENDING' || room.placement === null) {
        return fail(ERROR_CODES.CONFLICT, 'Placement phase is not active');
      }
      if (!Array.isArray(body?.ships) || body.ships.length !== 10) {
        return fail(ERROR_CODES.VALIDATION_ERROR, 'Fleet must contain exactly 10 ships');
      }
      const readyIds = new Set(room.placement.readyPlayerIds);
      readyIds.add(userId);
      room.placement = { ...room.placement, readyPlayerIds: [...readyIds] };
      const shouldStart = room.players.every((player) => readyIds.has(player.id));
      const view = emitRoomState(room);
      if (shouldStart) {
        const code = room.roomCode;
        setTrackedTimeout(() => startBattle(code), 0);
      }
      return { success: true, data: view };
    });

    registerAckHandler<LeaveRoomResult>(ROOM_EVENTS.LEAVE, async (payload) => {
      const roomCode = (payload as { roomCode?: string } | undefined)?.roomCode?.toUpperCase();
      const room = roomCode !== undefined ? rooms.get(roomCode) : undefined;
      if (room === undefined || !room.players.some((player) => player.id === userId)) {
        return fail(ERROR_CODES.NOT_FOUND, 'Room not found');
      }
      const isHost = room.players[0]?.id === userId;
      if (room.status === 'IN_PROGRESS') {
        return fail(ERROR_CODES.CONFLICT, 'Use surrender to leave an active game');
      }
      if (isHost) {
        const cancelled = cancelPendingInvitesWhere((invite) => invite.roomCode === room.roomCode);
        clearRoomTimers(room);
        rooms.delete(room.roomCode);
        gameViewsByRoom.delete(room.roomCode);
        await socket.leave(room.roomCode);
        for (const invite of cancelled) {
          emitInviteUpdatedToBoth(invite);
        }
        emitToRoom(room.roomCode, ROOM_EVENTS.CLOSED, { roomCode: room.roomCode, reason: 'Host left the room' });
        return { success: true, data: { closed: true, roomCode: room.roomCode } };
      }
      room.players = room.players.filter((player) => player.id !== userId);
      room.readyPlayerIds.delete(userId);
      await socket.leave(room.roomCode);
      const view = emitRoomState(room);
      return { success: true, data: { closed: false, view } };
    });

    registerAckHandler<RoomView>(ROOM_EVENTS.SURRENDER, (payload) => {
      const roomCode = (payload as { roomCode?: string } | undefined)?.roomCode?.toUpperCase();
      const room = roomCode !== undefined ? rooms.get(roomCode) : undefined;
      if (room === undefined || !room.players.some((player) => player.id === userId)) {
        return fail(ERROR_CODES.NOT_FOUND, 'Room not found');
      }
      const opponent = room.players.find((player) => player.id !== userId);
      room.status = 'FORFEITED';
      room.game = room.game === null ? null : { ...room.game, status: 'FORFEITED', winnerId: opponent?.id ?? null };
      const view = toRoomView(room);
      rooms.delete(room.roomCode);
      gameViewsByRoom.delete(room.roomCode);
      return { success: true, data: view };
    });

    registerAckHandler<RoomView>(ROOM_EVENTS.RECONNECT, async (payload) => {
      const roomCode = (payload as { roomCode?: string } | undefined)?.roomCode?.toUpperCase();
      const room = roomCode !== undefined ? rooms.get(roomCode) : undefined;
      if (room === undefined || !room.players.some((player) => player.id === userId)) {
        return fail(ERROR_CODES.NOT_FOUND, 'Room not found');
      }
      if (room.status === 'FINISHED' || room.status === 'FORFEITED') {
        return fail(ERROR_CODES.CONFLICT, 'Room is closed');
      }
      room.players = room.players.map((player) => (player.id === userId ? { ...player, connected: true } : player));
      await socket.join(room.roomCode);
      const view = emitRoomState(room);
      const playerView = gameViewsByRoom.get(room.roomCode)?.get(userId);
      if (playerView !== undefined) {
        recordAndEmitSocket(socket, GAME_EVENTS.STATE, playerView);
      }
      return { success: true, data: view };
    });

    registerAckHandler<ShotResult>(GAME_EVENTS.SHOT, (payload) => {
      const body = payload as { roomCode?: string; x?: number; y?: number } | undefined;
      const roomCode = body?.roomCode?.toUpperCase();
      const room = roomCode !== undefined ? rooms.get(roomCode) : undefined;
      const views = roomCode !== undefined ? gameViewsByRoom.get(roomCode) : undefined;
      const x = body?.x;
      const y = body?.y;
      if (room === undefined || views === undefined || x === undefined || y === undefined) {
        return fail(ERROR_CODES.NOT_FOUND, 'Game is not in progress');
      }
      const currentView = views.get(userId);
      const otherPlayer = room.players.find((player) => player.id !== userId);
      if (currentView === undefined || otherPlayer === undefined || room.status !== 'IN_PROGRESS') {
        return fail(ERROR_CODES.CONFLICT, 'Game is not in progress');
      }
      currentView.enemyField = markMiss(currentView.enemyField, x, y);
      const otherView = views.get(otherPlayer.id);
      if (otherView !== undefined) {
        otherView.ownField = markMiss(otherView.ownField, x, y);
      }
      for (const player of room.players) {
        const playerView = views.get(player.id);
        if (playerView !== undefined) {
          const nextView: PlayerGameView = {
            ...playerView,
            game: { ...playerView.game, currentTurnUserId: otherPlayer.id },
          };
          views.set(player.id, nextView);
          emitToUser(player.id, GAME_EVENTS.STATE, nextView);
        }
      }
      if (room.game !== null) {
        room.game = { ...room.game, currentTurnUserId: otherPlayer.id };
      }
      emitRoomState(room);
      const updatedOwn = views.get(userId) ?? currentView;
      return {
        success: true,
        data: {
          cell: { x, y, state: 'miss' },
          message: 'Промахнулся',
          view: updatedOwn,
        },
      };
    });

    registerAckHandler<{ invite: BattleInviteView }>(INVITE_EVENTS.SEND, (payload) => {
      const body = payload as { roomCode?: string; inviteeId?: string } | undefined;
      if (body?.roomCode === undefined || body.inviteeId === undefined) {
        return fail(ERROR_CODES.VALIDATION_ERROR, 'Invalid invite payload');
      }
      return performSendInvite(userId, body.roomCode, body.inviteeId);
    });

    registerAckHandler<RoomView>(INVITE_EVENTS.ACCEPT, async (payload) => {
      if (!inviteActionLimiter.check(`invite-action:${userId}`)) {
        return fail(ERROR_CODES.RATE_LIMITED, 'Too many requests');
      }
      const inviteId = (payload as { inviteId?: string } | undefined)?.inviteId;
      const invite = inviteId !== undefined ? invites.get(inviteId) : undefined;
      if (invite === undefined || invite.invitee.userId !== userId) {
        return fail(ERROR_CODES.NOT_FOUND, 'Invite not found');
      }

      if (invite.status === 'EXPIRED') {
        return fail(ERROR_CODES.INVITE_EXPIRED, 'Invite has expired');
      }
      if (invite.status === 'ACCEPTED') {
        const existingRoom = rooms.get(invite.roomCode);
        if (existingRoom === undefined) {
          return fail(ERROR_CODES.INVITE_NOT_PENDING, 'Room is no longer available');
        }
        await socket.join(existingRoom.roomCode);
        return { success: true, data: toRoomView(existingRoom) };
      }
      if (invite.status !== 'PENDING') {
        return fail(ERROR_CODES.INVITE_NOT_PENDING, 'Invite is no longer pending');
      }
      if (Date.parse(invite.expiresAt) <= Date.now()) {
        const expired = transitionInvite(invite, 'EXPIRED');
        emitInviteUpdatedToBoth(expired);
        return fail(ERROR_CODES.INVITE_EXPIRED, 'Invite has expired');
      }
      if (!areFriends(userId, invite.initiator.userId)) {
        return fail(ERROR_CODES.NOT_FRIENDS, 'You can only accept invites from friends');
      }

      const room = rooms.get(invite.roomCode);
      if (room === undefined || room.status !== 'PENDING' || Date.parse(room.expiresAt) <= Date.now()) {
        const cancelled = transitionInvite(invite, 'CANCELLED');
        emitInviteUpdatedToBoth(cancelled);
        return fail(ERROR_CODES.INVITE_ROOM_UNAVAILABLE, 'Room is not accepting players');
      }
      const alreadyInRoom = room.players.some((player) => player.id === userId);
      if (!alreadyInRoom && room.players.length >= 2) {
        const cancelled = transitionInvite(invite, 'CANCELLED');
        emitInviteUpdatedToBoth(cancelled);
        return fail(ERROR_CODES.INVITE_ROOM_UNAVAILABLE, 'Room is full');
      }
      if (activeRoomForUser(userId, room.roomCode) !== undefined) {
        // Production behavior on active-game conflict: invite stays PENDING, current room/game untouched.
        return fail(ERROR_CODES.CONFLICT, 'Player already has an active game');
      }

      if (!alreadyInRoom) {
        const invitee = users.get(userId);
        if (invitee !== undefined) {
          room.players = [
            ...room.players,
            { id: invitee.id, displayName: invitee.displayName, ready: false, connected: true },
          ];
        }
      }
      const roomView = toRoomView(room);
      rooms.set(room.roomCode, room);
      await socket.join(room.roomCode);

      const accepted = transitionInvite(invite, 'ACCEPTED');
      // Production packet order: room:state -> invite:updated ACCEPTED (both user rooms) -> ack.
      emitToRoom(room.roomCode, ROOM_EVENTS.STATE, roomView);
      emitInviteUpdatedToBoth(accepted);
      return { success: true, data: roomView };
    });

    registerAckHandler<{ invite: BattleInviteView }>(INVITE_EVENTS.DECLINE, (payload) => {
      if (!inviteActionLimiter.check(`invite-action:${userId}`)) {
        return fail(ERROR_CODES.RATE_LIMITED, 'Too many requests');
      }
      const inviteId = (payload as { inviteId?: string } | undefined)?.inviteId;
      const invite = inviteId !== undefined ? invites.get(inviteId) : undefined;
      if (invite === undefined || invite.invitee.userId !== userId) {
        return fail(ERROR_CODES.NOT_FOUND, 'Invite not found');
      }
      if (invite.status === 'DECLINED') {
        return { success: true, data: { invite } };
      }
      if (invite.status !== 'PENDING') {
        return invite.status === 'EXPIRED'
          ? fail(ERROR_CODES.INVITE_EXPIRED, 'Invite has expired')
          : fail(ERROR_CODES.INVITE_NOT_PENDING, 'Invite is no longer pending');
      }
      const declined = transitionInvite(invite, 'DECLINED');
      emitInviteUpdatedToBoth(declined);
      return { success: true, data: { invite: declined } };
    });

    registerAckHandler<{ invite: BattleInviteView }>(INVITE_EVENTS.CANCEL, (payload) => {
      if (!inviteActionLimiter.check(`invite-action:${userId}`)) {
        return fail(ERROR_CODES.RATE_LIMITED, 'Too many requests');
      }
      const inviteId = (payload as { inviteId?: string } | undefined)?.inviteId;
      const invite = inviteId !== undefined ? invites.get(inviteId) : undefined;
      if (invite === undefined || invite.initiator.userId !== userId) {
        return fail(ERROR_CODES.NOT_FOUND, 'Invite not found');
      }
      if (invite.status === 'CANCELLED') {
        return { success: true, data: { invite } };
      }
      if (invite.status !== 'PENDING') {
        return invite.status === 'EXPIRED'
          ? fail(ERROR_CODES.INVITE_EXPIRED, 'Invite has expired')
          : fail(ERROR_CODES.INVITE_NOT_PENDING, 'Invite is no longer pending');
      }
      const cancelled = transitionInvite(invite, 'CANCELLED');
      emitInviteUpdatedToBoth(cancelled);
      return { success: true, data: { invite: cancelled } };
    });

    registerAckHandler(INVITE_EVENTS.SYNC, (payload) => {
      if (
        payload !== undefined &&
        (typeof payload !== 'object' || payload === null || Object.keys(payload).length > 0)
      ) {
        return fail(ERROR_CODES.VALIDATION_ERROR, 'Invalid sync payload');
      }
      if (!inviteSyncLimiter.check(`invite:sync:${userId}`)) {
        return fail(ERROR_CODES.RATE_LIMITED, 'Too many requests');
      }
      return { success: true, data: listPendingForSync(userId) };
    });

    socket.on('disconnect', () => {
      presenceDisconnect(userId, socket.id);
      for (const room of rooms.values()) {
        const member = room.players.find((player) => player.id === userId);
        if (member === undefined) {
          continue;
        }
        const stillAttached = hasUserSocketInRoom(io, userId, room.roomCode, socket.id);
        if (!stillAttached && member.connected) {
          member.connected = false;
          emitRoomState(room);
        }
      }
    });

    for (const invite of buildPendingInvites(userId)) {
      recordAndEmitSocket(socket, INVITE_EVENTS.NEW, { invite });
    }
  });

  const buildFriendsOverview = (callerId: string): FriendsOverviewPayload => {
    const friendIds = friendships.get(callerId) ?? new Set<string>();
    const friends: FriendView[] = [];
    for (const friendId of friendIds) {
      const friendUser = users.get(friendId);
      if (friendUser !== undefined) {
        friends.push({
          userId: friendUser.id,
          displayName: friendUser.displayName,
          online: isVisibleOnline(friendId),
        });
      }
    }
    friends.sort((a, b) => {
      const left = a.displayName.toLowerCase();
      const right = b.displayName.toLowerCase();
      if (left < right) return -1;
      if (left > right) return 1;
      return a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0;
    });

    const incoming: FriendRequestView[] = [];
    const outgoing: FriendRequestView[] = [];
    for (const request of requests.values()) {
      if (request.status !== 'PENDING') {
        continue;
      }
      const copy: FriendRequestView = {
        ...request,
        sender: { ...request.sender },
        receiver: { ...request.receiver },
      };
      if (request.receiver.userId === callerId) {
        incoming.push(copy);
      } else if (request.sender.userId === callerId) {
        outgoing.push(copy);
      }
    }
    const byNewest = (a: FriendRequestView, b: FriendRequestView) =>
      b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);
    incoming.sort(byNewest);
    outgoing.sort(byNewest);
    return { friends, incoming, outgoing };
  };

  const createFriendshipPair = (aId: string, bId: string): void => {
    friendships.get(aId)?.add(bId);
    friendships.get(bId)?.add(aId);
  };

  const handleHttpRoute = async (route: Route): Promise<void> => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const pathname = url.pathname;

    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    const fulfillJson = async (status: number, body: unknown): Promise<void> => {
      await route.fulfill({ status, headers: JSON_HEADERS, body: JSON.stringify(body) });
    };

    if (method === 'GET' && pathname === '/api/v1/health') {
      await fulfillJson(200, { success: true, data: { status: 'ok' } });
      return;
    }

    const authHeader = request.headers()['authorization'] ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length) : '';
    const callerId = tokenToUserId.get(token);
    if (callerId === undefined) {
      await fulfillJson(401, { success: false, message: 'Unauthorized', code: ERROR_CODES.UNAUTHORIZED });
      return;
    }

    const caller = users.get(callerId);
    if (caller === undefined) {
      await fulfillJson(401, { success: false, message: 'Unauthorized', code: ERROR_CODES.UNAUTHORIZED });
      return;
    }

    if (method === 'GET' && pathname === '/api/v1/auth/me') {
      await fulfillJson(200, {
        success: true,
        data: {
          id: caller.id,
          email: caller.email,
          displayName: caller.displayName,
          emailVerified: caller.emailVerified,
          presenceMode: caller.presenceMode,
        },
      });
      return;
    }

    if (method === 'GET' && pathname === '/api/v1/auth/me/stats') {
      await fulfillJson(200, { success: true, data: { wins: 1, losses: 0 } });
      return;
    }

    if (method === 'POST' && pathname === '/api/v1/auth/logout') {
      await fulfillJson(200, { success: true, data: { message: 'ok' } });
      return;
    }

    if (method === 'GET' && pathname === '/api/v1/friends') {
      friendsGetCounts.set(callerId, (friendsGetCounts.get(callerId) ?? 0) + 1);
      await fulfillJson(200, { success: true, data: buildFriendsOverview(callerId) });
      return;
    }

    if (method === 'POST' && pathname === '/api/v1/friends/requests') {
      if (!friendRequestLimiter.check(`friends:request:${callerId}`)) {
        await fulfillJson(429, {
          success: false,
          status: 429,
          message: 'Too many requests',
          code: ERROR_CODES.RATE_LIMITED,
        });
        return;
      }
      const body = JSON.parse(request.postData() ?? '{}') as { displayName?: unknown };
      const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
      if (!displayName) {
        await fulfillJson(400, {
          success: false,
          message: 'Display name is required',
          code: ERROR_CODES.VALIDATION_ERROR,
        });
        return;
      }
      const target = [...users.values()].find((user) => user.displayName.toLowerCase() === displayName.toLowerCase());
      if (target === undefined) {
        await fulfillJson(404, { success: false, message: 'User not found', code: ERROR_CODES.USER_NOT_FOUND });
        return;
      }
      if (target.id === callerId) {
        await fulfillJson(409, {
          success: false,
          message: 'You cannot send a friend request to yourself',
          code: ERROR_CODES.FRIEND_SELF_REQUEST,
        });
        return;
      }
      if (areFriends(callerId, target.id)) {
        await fulfillJson(409, {
          success: false,
          message: 'You are already friends with this user',
          code: ERROR_CODES.ALREADY_FRIENDS,
        });
        return;
      }

      const pending = [...requests.values()].find(
        (req) =>
          req.status === 'PENDING' &&
          ((req.sender.userId === callerId && req.receiver.userId === target.id) ||
            (req.sender.userId === target.id && req.receiver.userId === callerId)),
      );

      if (pending !== undefined) {
        if (pending.sender.userId === callerId) {
          await fulfillJson(200, { success: true, data: { request: pending } });
          return;
        }
        const nowIso = new Date().toISOString();
        const accepted: FriendRequestView = {
          ...pending,
          status: 'ACCEPTED',
          respondedAt: nowIso,
          updatedAt: nowIso,
        };
        requests.set(accepted.id, accepted);
        createFriendshipPair(callerId, target.id);
        for (const uid of new Set([accepted.sender.userId, accepted.receiver.userId])) {
          emitToUser(uid, FRIENDS_EVENTS.REQUEST_UPDATED, { request: accepted });
        }
        await fulfillJson(200, { success: true, data: { request: accepted } });
        return;
      }

      requestSequence += 1;
      const nowIso = nextIso();
      const created: FriendRequestView = {
        id: `req-${requestSequence}`,
        sender: toUserRef(caller),
        receiver: toUserRef(target),
        status: 'PENDING',
        createdAt: nowIso,
        updatedAt: nowIso,
        respondedAt: null,
      };
      requests.set(created.id, created);
      emitToUser(target.id, FRIENDS_EVENTS.REQUEST_NEW, { request: created });
      await fulfillJson(201, { success: true, data: { request: created } });
      return;
    }

    const acceptMatch = /^\/api\/v1\/friends\/requests\/([^/]+)\/accept$/.exec(pathname);
    if (method === 'POST' && acceptMatch !== null) {
      const requestId = decodeURIComponent(acceptMatch[1]);
      const found = requests.get(requestId);
      if (found === undefined || found.receiver.userId !== callerId) {
        await fulfillJson(404, {
          success: false,
          message: 'Friend request not found',
          code: ERROR_CODES.NOT_FOUND,
        });
        return;
      }
      if (found.status === 'ACCEPTED') {
        const sender = users.get(found.sender.userId);
        await fulfillJson(200, {
          success: true,
          data: {
            friendship: {
              id: `fs-existing-${found.id}`,
              userId: found.sender.userId,
              displayName: sender?.displayName ?? found.sender.displayName,
              createdAt: found.respondedAt ?? found.updatedAt,
            },
          },
        });
        return;
      }
      if (found.status !== 'PENDING') {
        await fulfillJson(409, {
          success: false,
          message: 'Friend request has already been processed',
          code: ERROR_CODES.FRIEND_REQUEST_PROCESSED,
        });
        return;
      }
      const nowIso = new Date().toISOString();
      const accepted: FriendRequestView = {
        ...found,
        status: 'ACCEPTED',
        respondedAt: nowIso,
        updatedAt: nowIso,
      };
      requests.set(accepted.id, accepted);
      createFriendshipPair(found.sender.userId, callerId);
      friendshipSequence += 1;
      for (const uid of new Set([accepted.sender.userId, accepted.receiver.userId])) {
        emitToUser(uid, FRIENDS_EVENTS.REQUEST_UPDATED, { request: accepted });
      }
      await fulfillJson(200, {
        success: true,
        data: {
          friendship: {
            id: `fs-${friendshipSequence}`,
            userId: accepted.sender.userId,
            displayName: accepted.sender.displayName,
            createdAt: nowIso,
          },
        },
      });
      return;
    }

    const declineMatch = /^\/api\/v1\/friends\/requests\/([^/]+)\/decline$/.exec(pathname);
    if (method === 'POST' && declineMatch !== null) {
      const requestId = decodeURIComponent(declineMatch[1]);
      const found = requests.get(requestId);
      if (found === undefined || found.receiver.userId !== callerId) {
        await fulfillJson(404, {
          success: false,
          message: 'Friend request not found',
          code: ERROR_CODES.NOT_FOUND,
        });
        return;
      }
      if (found.status === 'DECLINED') {
        await fulfillJson(200, { success: true, data: { request: found } });
        return;
      }
      if (found.status !== 'PENDING') {
        await fulfillJson(409, {
          success: false,
          message: 'Friend request has already been processed',
          code: ERROR_CODES.FRIEND_REQUEST_PROCESSED,
        });
        return;
      }
      const nowIso = new Date().toISOString();
      const declined: FriendRequestView = {
        ...found,
        status: 'DECLINED',
        respondedAt: nowIso,
        updatedAt: nowIso,
      };
      requests.set(declined.id, declined);
      for (const uid of new Set([declined.sender.userId, declined.receiver.userId])) {
        emitToUser(uid, FRIENDS_EVENTS.REQUEST_UPDATED, { request: declined });
      }
      await fulfillJson(200, { success: true, data: { request: declined } });
      return;
    }

    if (method === 'PATCH' && pathname === '/api/v1/friends/presence-mode') {
      const body = JSON.parse(request.postData() ?? '{}') as { mode?: unknown };
      if (body.mode !== 'AUTO' && body.mode !== 'INVISIBLE') {
        await fulfillJson(400, {
          success: false,
          message: 'Invalid presence mode',
          code: ERROR_CODES.VALIDATION_ERROR,
        });
        return;
      }
      caller.presenceMode = body.mode;
      const entry = presenceEntries.get(callerId);
      if (entry !== undefined) {
        entry.mode = body.mode;
        applyVisibleState(callerId, entry);
      }
      await fulfillJson(200, { success: true, data: { mode: body.mode } });
      return;
    }

    const friendDeleteMatch = /^\/api\/v1\/friends\/([^/]+)$/.exec(pathname);
    if (method === 'DELETE' && friendDeleteMatch !== null) {
      const targetUserId = decodeURIComponent(friendDeleteMatch[1]);
      const hadFriendship = areFriends(callerId, targetUserId);
      friendships.get(callerId)?.delete(targetUserId);
      friendships.get(targetUserId)?.delete(callerId);

      const cancelled = cancelPendingInvitesWhere(
        (invite) =>
          (invite.initiator.userId === callerId && invite.invitee.userId === targetUserId) ||
          (invite.initiator.userId === targetUserId && invite.invitee.userId === callerId),
      );

      if (hadFriendship) {
        emitToUser(callerId, FRIENDS_EVENTS.FRIEND_REMOVED, { friendId: targetUserId });
        emitToUser(targetUserId, FRIENDS_EVENTS.FRIEND_REMOVED, { friendId: callerId });
      }
      for (const invite of cancelled) {
        emitInviteUpdatedToBoth(invite);
      }
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    await fulfillJson(404, { success: false, message: 'Not found' });
  };

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(options.port ?? 0, '127.0.0.1', () => resolve());
  });

  const boundPort = (httpServer.address() as { port: number }).port;
  const wsUrl = `ws://127.0.0.1:${boundPort}`;

  return {
    port: boundPort,
    wsUrl,

    close: () => {
      closePromise ??= new Promise<void>((resolve) => {
        closed = true;
        clearAllTimers();
        for (const client of rawClients) {
          client.removeAllListeners();
          client.disconnect();
        }
        rawClients.clear();
        presenceEntries.clear();
        io.disconnectSockets(true);
        io.close(() => {
          if (httpServer.listening) {
            httpServer.close(() => resolve());
          } else {
            resolve();
          }
        });
      });
      return closePromise;
    },

    reset: () => {
      clearAllTimers();
      deliveredEvents.length = 0;
      friendsGetCounts.clear();
      invites.clear();
      rooms.clear();
      gameViewsByRoom.clear();
      requests.clear();
      friendships.clear();
      onlineOverrides.clear();
      presenceEntries.clear();
      users.clear();
      tokenToUserId.clear();
      inviteTtlMs = defaultInviteTtlMs;
      inviteSendLimiter.clear();
      invitePairLimiter.clear();
      inviteActionLimiter.clear();
      inviteSyncLimiter.clear();
      friendRequestLimiter.clear();
      for (const client of rawClients) {
        client.removeAllListeners();
        client.disconnect();
      }
      rawClients.clear();
      seedDefaultUsers();
      io.disconnectSockets(true);
    },

    routeHttp: async (context: BrowserContext) => {
      await context.route('http://localhost:3001/**', handleHttpRoute);
    },

    getUser: (userId) => {
      const user = users.get(userId);
      if (user === undefined) {
        throw new Error(`Unknown mock user ${userId}`);
      }
      return {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        emailVerified: user.emailVerified,
        presenceMode: user.presenceMode,
      };
    },

    addUser: (spec) => {
      const token = spec.token ?? `token-${spec.id}`;
      addUserRecord({
        id: spec.id,
        token,
        email: spec.email ?? `${spec.id}@example.test`,
        displayName: spec.displayName,
        emailVerified: true,
        presenceMode: 'AUTO',
      });
      if (spec.online !== undefined) {
        onlineOverrides.set(spec.id, spec.online);
      }
    },

    setOnlineOverride: (userId, online) => {
      if (online === null) {
        onlineOverrides.delete(userId);
      } else {
        onlineOverrides.set(userId, online);
      }
    },

    makeFriends: (aId, bId) => {
      createFriendshipPair(aId, bId);
    },

    areFriends: (aId, bId) => areFriends(aId, bId),
    getFriendIds: (userId) => [...(friendships.get(userId) ?? new Set<string>())],

    seedFriendRequest: (senderId, receiverId) => {
      const sender = users.get(senderId);
      const receiver = users.get(receiverId);
      if (sender === undefined || receiver === undefined) {
        throw new Error('Cannot seed friend request for unknown user');
      }
      requestSequence += 1;
      const nowIso = nextIso();
      const request: FriendRequestView = {
        id: `seed-req-${requestSequence}`,
        sender: toUserRef(sender),
        receiver: toUserRef(receiver),
        status: 'PENDING',
        createdAt: nowIso,
        updatedAt: nowIso,
        respondedAt: null,
      };
      requests.set(request.id, request);
      return request;
    },

    getInvite: (inviteId) => invites.get(inviteId),
    getInvites: () => [...invites.values()],
    getRoom: (roomCode) => {
      const room = rooms.get(roomCode);
      return room === undefined ? undefined : toRoomView(room);
    },
    getActiveRoomForUser: (userId) => {
      const room = activeRoomForUser(userId);
      return room === undefined ? undefined : toRoomView(room);
    },
    createRoomForUser: (userId) => createRoomInternal(userId),
    sendInviteForUser: (initiatorId, roomCode, inviteeId) => performSendInvite(initiatorId, roomCode, inviteeId),
    cancelInviteOnServer: (inviteId) => {
      const invite = invites.get(inviteId);
      if (invite === undefined || invite.status !== 'PENDING') {
        return;
      }
      const cancelled = transitionInvite(invite, 'CANCELLED');
      emitInviteUpdatedToBoth(cancelled);
    },
    setInviteTtlMs: (ms) => {
      inviteTtlMs = ms;
    },
    getSocketCount: (userId) => {
      const entry = presenceEntries.get(userId);
      return entry === undefined ? 0 : entry.socketIds.size;
    },
    getFriendsGetCount: (userId) => friendsGetCounts.get(userId) ?? 0,
    getDeliveredEvents: (userId) =>
      userId === undefined ? [...deliveredEvents] : deliveredEvents.filter((event) => event.recipientUserId === userId),
    clearDeliveredEvents: () => {
      deliveredEvents.length = 0;
    },

    dropUserConnections: (userId) => {
      const targets: ServerSocket[] = [];
      for (const socket of io.sockets.sockets.values()) {
        if (socket.data.userId === userId) {
          targets.push(socket);
        }
      }
      for (const socket of targets) {
        socket.conn.close();
      }
    },

    connectRawUser: (userId) =>
      new Promise<RawClientHandle>((resolve, reject) => {
        const user = users.get(userId);
        if (user === undefined) {
          reject(new Error(`Unknown mock user ${userId}`));
          return;
        }
        const client = createClientIo(wsUrl, {
          auth: { token: user.token },
          transports: ['websocket'],
          reconnection: false,
          forceNew: true,
        });
        rawClients.add(client);

        const timeout = setTrackedTimeout(() => {
          client.disconnect();
          rawClients.delete(client);
          reject(new Error(`Raw socket connect timeout for ${userId}`));
        }, 5_000);

        client.once('connect', () => {
          clearTrackedTimeout(timeout);
          resolve({
            client,
            emitAck: <T>(event: string, payload?: unknown) =>
              new Promise<SocketAck<T>>((resolveAck, rejectAck) => {
                client.timeout(5_000).emit(event, payload, (err: Error | null, response?: SocketAck<T>) => {
                  if (err !== null) {
                    rejectAck(err);
                    return;
                  }
                  if (response !== undefined) {
                    resolveAck(response);
                  } else {
                    rejectAck(new Error('Missing ack response'));
                  }
                });
              }),
            close: () => {
              clearTrackedTimeout(timeout);
              rawClients.delete(client);
              client.removeAllListeners();
              client.disconnect();
            },
          });
        });

        client.once('connect_error', (error) => {
          clearTrackedTimeout(timeout);
          rawClients.delete(client);
          client.disconnect();
          reject(error);
        });
      }),
  };
}
