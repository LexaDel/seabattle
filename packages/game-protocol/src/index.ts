import { z } from 'zod';

export const ROOM_EVENTS = {
  CREATE: 'room:create',
  JOIN: 'room:join',
  READY: 'room:ready',
  START: 'room:start',
  PLACEMENT: 'room:placement',
  LEAVE: 'room:leave',
  RECONNECT: 'room:reconnect',
  SURRENDER: 'room:surrender',
  STATE: 'room:state',
  CLOSED: 'room:closed',
  ERROR: 'room:error',
} as const;

export const GAME_EVENTS = {
  SHOT: 'game:shot',
  STATE: 'game:state',
} as const;

export const FRIENDS_EVENTS = {
  REQUEST_NEW: 'friends:request:new',
  REQUEST_UPDATED: 'friends:request:updated',
  FRIEND_REMOVED: 'friends:friend:removed',
  PRESENCE_UPDATED: 'friends:presence:updated',
} as const;

export const INVITE_EVENTS = {
  SEND: 'invite:send',
  ACCEPT: 'invite:accept',
  DECLINE: 'invite:decline',
  CANCEL: 'invite:cancel',
  NEW: 'invite:new',
  UPDATED: 'invite:updated',
} as const;

export const ERROR_CODES = {
  NETWORK_ERROR: 'NETWORK_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  FORBIDDEN: 'FORBIDDEN',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  GONE: 'GONE',
  RATE_LIMITED: 'RATE_LIMITED',
  UNSUPPORTED_PERIOD: 'UNSUPPORTED_PERIOD',
  IDEMPOTENCY_IN_PROGRESS: 'IDEMPOTENCY_IN_PROGRESS',
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  FRIEND_SELF_REQUEST: 'FRIEND_SELF_REQUEST',
  ALREADY_FRIENDS: 'ALREADY_FRIENDS',
  FRIEND_REQUEST_PROCESSED: 'FRIEND_REQUEST_PROCESSED',
  NOT_FRIENDS: 'NOT_FRIENDS',
  FRIEND_OFFLINE: 'FRIEND_OFFLINE',
  INVITE_EXPIRED: 'INVITE_EXPIRED',
  INVITE_NOT_PENDING: 'INVITE_NOT_PENDING',
  INVITE_ROOM_UNAVAILABLE: 'INVITE_ROOM_UNAVAILABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

const ERROR_CODE_VALUES = Object.values(ERROR_CODES) as [ErrorCode, ...ErrorCode[]];

export const errorCodeSchema = z.enum(ERROR_CODE_VALUES);

const errorWithCodeSchema = z.object({ code: errorCodeSchema });

export function isErrorCode(value: unknown): value is ErrorCode {
  return errorCodeSchema.safeParse(value).success;
}

export function extractErrorCode(error: unknown): ErrorCode | null {
  const result = errorWithCodeSchema.safeParse(error);

  return result.success ? result.data.code : null;
}

export function userRoom(userId: string): string {
  return `user:${userId}`;
}

export type RoomStatus = 'PENDING' | 'IN_PROGRESS' | 'FINISHED' | 'FORFEITED';

export interface RoomPlayerView {
  id: string;
  displayName: string;
  ready: boolean;
  connected: boolean;
}

export interface GamePlayerView {
  id: string;
  displayName: string;
  kills: number;
  misses: number;
}

export interface PlayerShipView {
  id: number;
  size: number;
  sunk: boolean;
}

export interface PlayerFleetView {
  total: number;
  remaining: number;
  /** Revealed ships: the full fleet for the viewer, only sunk ships for the opponent. */
  ships: PlayerShipView[];
}

export interface GameStateView {
  roomCode: string;
  status: RoomStatus;
  currentTurnUserId: string | null;
  turnDeadline: string | null;
  winnerId: string | null;
  message: string;
  players: GamePlayerView[];
  pausedUserId: string | null;
  reconnectDeadline: string | null;
}

export type FieldCellState = 'empty' | 'miss' | 'hit' | 'sunk';

export interface FieldCellView {
  x: number;
  y: number;
  state: FieldCellState;
  /** Ship id on the player's own field, `-1` for unknown or empty cells. */
  ship: number;
  highlight: boolean;
}

export interface FieldRowView {
  x: number;
  cells: FieldCellView[];
}

export interface FieldView {
  size: number;
  rows: FieldRowView[];
}

export interface PlayerGameView {
  game: GameStateView;
  ownField: FieldView;
  enemyField: FieldView;
  ownFleet: PlayerFleetView;
  enemyFleet: PlayerFleetView;
}

export interface GameStateEvent {
  userId: string;
  view: PlayerGameView;
}

export interface RoomPlacementView {
  deadline: string;
  readyPlayerIds: string[];
}

export interface RoomView {
  roomCode: string;
  status: RoomStatus;
  players: RoomPlayerView[];
  winnerId: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  expiresAt: string | null;
  game: GameStateView | null;
  placement: RoomPlacementView | null;
}

export type LeaveRoomResult = { closed: false; view: RoomView } | { closed: true; roomCode: string };

export type PlacementResult = RoomView;

export interface ShotResult {
  cell: {
    x: number;
    y: number;
    state: string;
  };
  message: string;
  view: PlayerGameView;
}

export interface RoomClosedEvent {
  roomCode: string;
  reason: string;
}

export interface RoomErrorEvent {
  message: string;
  code?: ErrorCode;
}

export interface SocketAckSuccess<T> {
  success: true;
  data: T;
}

export interface SocketAckError {
  success: false;
  message: string;
  code?: ErrorCode;
}

export type SocketAck<T> = SocketAckSuccess<T> | SocketAckError;

const ROOM_CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;
const COORDINATE_MIN = 0;
const COORDINATE_MAX = 9;
const SHIP_COUNT = 10;
const SHIP_ID_MIN = 0;
const SHIP_ID_MAX = 9;

export const roomCodeSchema = z
  .string({ error: 'Room code is required' })
  .trim()
  .transform((value) => value.toUpperCase())
  .refine((value) => ROOM_CODE_PATTERN.test(value), 'Invalid room code');

export const roomCodePayloadSchema = z
  .object({
    roomCode: roomCodeSchema,
  })
  .strict();

export const readyPayloadSchema = roomCodePayloadSchema
  .extend({
    ready: z.boolean({
      error: (issue) => (issue.input === undefined ? 'Ready flag is required' : 'Ready flag must be a boolean'),
    }),
  })
  .strict();

const coordinateSchema = z
  .number({
    error: (issue) => (issue.input === undefined ? 'Coordinates are required' : 'Coordinates must be numbers'),
  })
  .int('Coordinates must be integers from 0 to 9')
  .min(COORDINATE_MIN, 'Coordinates must be integers from 0 to 9')
  .max(COORDINATE_MAX, 'Coordinates must be integers from 0 to 9');

export const shotPayloadSchema = roomCodePayloadSchema
  .extend({
    x: coordinateSchema,
    y: coordinateSchema,
  })
  .strict();

const shipIdSchema = z
  .number({
    error: (issue) => (issue.input === undefined ? 'Ship id is required' : 'Ship id must be a number'),
  })
  .int('Ship id must be an integer from 0 to 9')
  .min(SHIP_ID_MIN, 'Ship id must be an integer from 0 to 9')
  .max(SHIP_ID_MAX, 'Ship id must be an integer from 0 to 9');

export const placementOrientationSchema = z.enum(['horizontal', 'vertical'], {
  error: (issue) =>
    issue.input === undefined ? 'Ship orientation is required' : 'Ship orientation must be horizontal or vertical',
});

export const placementShipSchema = z
  .object({
    id: shipIdSchema,
    x: coordinateSchema,
    y: coordinateSchema,
    orientation: placementOrientationSchema,
  })
  .strict();

export const placementPayloadSchema = roomCodePayloadSchema
  .extend({
    ships: z
      .array(placementShipSchema, {
        error: (issue) => (issue.input === undefined ? 'Ships are required' : 'Ships must be an array'),
      })
      .length(SHIP_COUNT, `Fleet must contain exactly ${SHIP_COUNT} ships`)
      .refine((ships) => new Set(ships.map((ship) => ship.id)).size === ships.length, 'Ship ids must be unique'),
  })
  .strict();

export const friendsPresenceUpdatedSchema = z
  .object({
    userId: z.string().trim().min(1).max(128),
    online: z.boolean(),
  })
  .strict();

export const inviteSendPayloadSchema = z
  .object({
    roomCode: roomCodeSchema,
    inviteeId: z.string().trim().min(1).max(128),
  })
  .strict();

export const inviteIdPayloadSchema = z
  .object({
    inviteId: z.string().trim().min(1).max(128),
  })
  .strict();

export const battleInviteStatusSchema = z.enum(['PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED']);

export const battleInviteUserRefSchema = z
  .object({
    userId: z.string().min(1),
    displayName: z.string().min(1),
  })
  .strict();

export const battleInviteViewSchema = z
  .object({
    id: z.string().min(1),
    roomCode: z.string().min(1),
    initiator: battleInviteUserRefSchema,
    invitee: battleInviteUserRefSchema,
    status: battleInviteStatusSchema,
    createdAt: z.iso.datetime(),
    expiresAt: z.iso.datetime(),
    respondedAt: z.iso.datetime().nullable(),
    version: z.number().int().nonnegative(),
  })
  .strict();

export const battleInviteEventPayloadSchema = z
  .object({
    invite: battleInviteViewSchema,
  })
  .strict();

export const friendRequestViewPayloadSchema = z
  .object({
    id: z.string().min(1),
    sender: battleInviteUserRefSchema,
    receiver: battleInviteUserRefSchema,
    status: z.enum(['PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED']),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    respondedAt: z.iso.datetime().nullable(),
  })
  .strict();

export const friendRequestEventPayloadSchema = z
  .object({
    request: friendRequestViewPayloadSchema,
  })
  .strict();

export const friendsFriendRemovedPayloadSchema = z
  .object({
    friendId: z.string().min(1),
  })
  .strict();

export type RoomCode = z.infer<typeof roomCodeSchema>;
export type RoomCodePayload = z.infer<typeof roomCodePayloadSchema>;
export type ReadyPayload = z.infer<typeof readyPayloadSchema>;
export type ShotPayload = z.infer<typeof shotPayloadSchema>;
export type PlacementOrientation = z.infer<typeof placementOrientationSchema>;
export type PlacementShipPayload = z.infer<typeof placementShipSchema>;
export type PlacementPayload = z.infer<typeof placementPayloadSchema>;
export type FriendsPresenceUpdatedPayload = z.infer<typeof friendsPresenceUpdatedSchema>;
export type InviteSendPayload = z.infer<typeof inviteSendPayloadSchema>;
export type InviteIdPayload = z.infer<typeof inviteIdPayloadSchema>;
export type BattleInviteStatusView = z.infer<typeof battleInviteStatusSchema>;
export type BattleInviteView = z.infer<typeof battleInviteViewSchema>;
export type BattleInviteEventPayload = z.infer<typeof battleInviteEventPayloadSchema>;
export type FriendRequestEventPayload = z.infer<typeof friendRequestEventPayloadSchema>;
export type FriendsFriendRemovedPayload = z.infer<typeof friendsFriendRemovedPayloadSchema>;

export function parseRoomCodePayload(payload: unknown): RoomCodePayload {
  return parsePayload(roomCodePayloadSchema, payload);
}

export function parseReadyPayload(payload: unknown): ReadyPayload {
  return parsePayload(readyPayloadSchema, payload);
}

export function parseShotPayload(payload: unknown): ShotPayload {
  return parsePayload(shotPayloadSchema, payload);
}

export function parsePlacementPayload(payload: unknown): PlacementPayload {
  return parsePayload(placementPayloadSchema, payload);
}

export function parseInviteSendPayload(payload: unknown): InviteSendPayload {
  return parsePayload(inviteSendPayloadSchema, payload);
}

export function parseInviteIdPayload(payload: unknown): InviteIdPayload {
  return parsePayload(inviteIdPayloadSchema, payload);
}

export { toPlacementPayload } from './toPlacementPayload';

function parsePayload<T>(schema: z.ZodType<T>, payload: unknown): T {
  const result = schema.safeParse(payload);

  if (!result.success) {
    const error = new Error(result.error.issues[0]?.message ?? 'Invalid payload') as Error & { code: ErrorCode };
    error.code = ERROR_CODES.VALIDATION_ERROR;
    throw error;
  }

  return result.data;
}
