import { logger } from '../logger.js';
import { ApiError } from '../utils/ApiError.js';
import {
  cleanupExpiredRooms,
  createGame,
  getGameByRoomCode,
  joinGame,
  leavePendingGame,
  startGame,
  surrenderGame,
  type GameWithPlayers,
} from './game.service.js';

export const ROOM_TTL_MS = 15 * 60 * 1000;
export const ROOM_CLEANUP_INTERVAL_MS = 60 * 1000;

export interface RoomPlayerView {
  id: string;
  displayName: string;
  ready: boolean;
  connected: boolean;
}

export interface RoomView {
  roomCode: string;
  status: GameWithPlayers['status'];
  players: RoomPlayerView[];
  winnerId: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  expiresAt: string | null;
}

export type LeaveRoomResult = { closed: false; view: RoomView } | { closed: true; roomCode: string };

interface RoomMeta {
  game: GameWithPlayers;
  ready: Map<string, boolean>;
  connections: Map<string, Set<string>>;
}

interface SocketMembership {
  roomCode: string;
  userId: string;
}

export class RoomService {
  private readonly rooms = new Map<string, RoomMeta>();
  private readonly socketMemberships = new Map<string, SocketMembership>();
  private cleanupTimer?: NodeJS.Timeout;

  constructor(
    private readonly ttlMs = ROOM_TTL_MS,
    private readonly cleanupIntervalMs = ROOM_CLEANUP_INTERVAL_MS,
  ) {}

  async createRoom(userId: string, socketId: string): Promise<RoomView> {
    const game = await createGame({
      player1Id: userId,
      expiresAt: new Date(Date.now() + this.ttlMs),
    });
    const meta = this.createMeta(game);
    this.rooms.set(game.roomCode, meta);
    this.attach(meta, userId, socketId);
    return this.toView(meta);
  }

  async joinRoom(roomCode: string, userId: string, socketId: string): Promise<RoomView> {
    const game = await joinGame(this.normalizeRoomCode(roomCode), userId);
    const meta = await this.getActiveMeta(game.roomCode);
    meta.game = game;
    this.attach(meta, userId, socketId);
    return this.toView(meta);
  }

  async setReady(roomCode: string, userId: string, ready: boolean): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);

    if (meta.game.status !== 'PENDING') {
      throw new ApiError('Game has already started', 409);
    }

    this.assertParticipant(meta.game, userId);
    meta.ready.set(userId, ready);
    return this.toView(meta);
  }

  async startRoom(roomCode: string, userId: string): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);
    const { game } = meta;

    if (game.player1Id !== userId) {
      throw new ApiError('Only the room host can start the game', 403);
    }

    if (game.status !== 'PENDING') {
      throw new ApiError('Game has already started', 409);
    }

    if (game.player2Id === null) {
      throw new ApiError('Game needs two players', 400);
    }

    if (!this.areAllPlayersReady(game)) {
      throw new ApiError('Both players must be ready', 400);
    }

    meta.game = await startGame(game.id);
    return this.toView(meta);
  }

  async leaveRoom(roomCode: string, userId: string, socketId: string): Promise<LeaveRoomResult> {
    const meta = await this.getActiveMeta(roomCode);
    this.assertParticipant(meta.game, userId);

    const updatedGame = await leavePendingGame(meta.game.id, userId);
    this.detach(socketId);

    if (updatedGame === null) {
      const { roomCode: closedRoomCode } = meta.game;
      this.removeRoom(closedRoomCode);
      return { closed: true, roomCode: closedRoomCode };
    }

    meta.game = updatedGame;
    meta.ready.delete(userId);
    return { closed: false, view: this.toView(meta) };
  }

  async reconnectRoom(roomCode: string, userId: string, socketId: string): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);
    this.assertParticipant(meta.game, userId);

    if (meta.game.status === 'FINISHED' || meta.game.status === 'FORFEITED') {
      throw new ApiError('Room is closed', 409);
    }

    this.attach(meta, userId, socketId);
    return this.toView(meta);
  }

  async surrenderRoom(roomCode: string, userId: string): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);
    this.assertParticipant(meta.game, userId);
    meta.game = await surrenderGame(meta.game.id, userId);

    const view = this.toView(meta);
    this.removeRoom(meta.game.roomCode);
    return view;
  }

  disconnectSocket(socketId: string): { roomCode: string; view: RoomView } | null {
    const membership = this.socketMemberships.get(socketId);

    if (!membership) {
      return null;
    }

    this.socketMemberships.delete(socketId);
    const meta = this.rooms.get(membership.roomCode);

    if (!meta) {
      return null;
    }

    const connections = meta.connections.get(membership.userId);
    connections?.delete(socketId);

    if (connections?.size === 0) {
      meta.connections.delete(membership.userId);
    }

    return { roomCode: membership.roomCode, view: this.toView(meta) };
  }

  startCleanup(): void {
    if (this.cleanupTimer) {
      return;
    }

    this.cleanupTimer = setInterval(() => {
      void this.cleanup().catch((error: unknown) => {
        logger.error('Failed to clean up expired rooms', {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    }, this.cleanupIntervalMs);
    this.cleanupTimer.unref();
  }

  stopCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }

  private async cleanup(): Promise<void> {
    const now = new Date();
    await cleanupExpiredRooms(now);

    for (const [roomCode, meta] of this.rooms) {
      if (meta.game.status === 'PENDING' && meta.game.expiresAt && meta.game.expiresAt <= now) {
        this.removeRoom(roomCode);
      }
    }
  }

  private async getActiveMeta(roomCode: string): Promise<RoomMeta> {
    const normalizedCode = this.normalizeRoomCode(roomCode);
    let meta = this.rooms.get(normalizedCode);

    if (!meta) {
      const game = await getGameByRoomCode(normalizedCode);
      meta = this.createMeta(game);
      this.rooms.set(normalizedCode, meta);
    }

    if (meta.game.status === 'PENDING' && meta.game.expiresAt && meta.game.expiresAt.getTime() <= Date.now()) {
      await cleanupExpiredRooms(new Date());
      this.removeRoom(normalizedCode);
      throw new ApiError('Room has expired', 410);
    }

    return meta;
  }

  private createMeta(game: GameWithPlayers): RoomMeta {
    const ready = new Map<string, boolean>();
    ready.set(game.player1Id, false);

    if (game.player2Id) {
      ready.set(game.player2Id, false);
    }

    return {
      game,
      ready,
      connections: new Map<string, Set<string>>(),
    };
  }

  private attach(meta: RoomMeta, userId: string, socketId: string): void {
    this.assertParticipant(meta.game, userId);
    const roomCode = meta.game.roomCode;
    const previousMembership = this.socketMemberships.get(socketId);

    if (previousMembership && previousMembership.roomCode !== roomCode) {
      throw new ApiError('Socket is already connected to another room', 409);
    }

    const connections = meta.connections.get(userId) ?? new Set<string>();
    connections.add(socketId);
    meta.connections.set(userId, connections);
    this.socketMemberships.set(socketId, { roomCode, userId });
  }

  private detach(socketId: string): void {
    const membership = this.socketMemberships.get(socketId);

    if (!membership) {
      return;
    }

    this.socketMemberships.delete(socketId);
    const meta = this.rooms.get(membership.roomCode);
    const connections = meta?.connections.get(membership.userId);
    connections?.delete(socketId);

    if (connections?.size === 0) {
      meta?.connections.delete(membership.userId);
    }
  }

  private removeRoom(roomCode: string): void {
    this.rooms.delete(roomCode);

    for (const [socketId, membership] of this.socketMemberships) {
      if (membership.roomCode === roomCode) {
        this.socketMemberships.delete(socketId);
      }
    }
  }

  private areAllPlayersReady(game: GameWithPlayers): boolean {
    if (!this.rooms.get(game.roomCode)?.ready.get(game.player1Id)) {
      return false;
    }

    return game.player2Id !== null && this.rooms.get(game.roomCode)?.ready.get(game.player2Id) === true;
  }

  private assertParticipant(game: GameWithPlayers, userId: string): void {
    if (game.player1Id !== userId && game.player2Id !== userId) {
      throw new ApiError('Player is not a participant of this room', 403);
    }
  }

  private normalizeRoomCode(roomCode: string): string {
    if (typeof roomCode !== 'string' || roomCode.trim().length === 0) {
      throw new ApiError('Room code is required', 400);
    }

    return roomCode.trim().toUpperCase();
  }

  private toView(meta: RoomMeta): RoomView {
    const { game } = meta;
    const players: RoomPlayerView[] = [this.toPlayerView(meta, game.player1.id, game.player1.displayName)];

    if (game.player2) {
      players.push(this.toPlayerView(meta, game.player2.id, game.player2.displayName));
    }

    return {
      roomCode: game.roomCode,
      status: game.status,
      players,
      winnerId: game.winnerId,
      startedAt: game.startedAt?.toISOString() ?? null,
      finishedAt: game.finishedAt?.toISOString() ?? null,
      expiresAt: game.expiresAt?.toISOString() ?? null,
    };
  }

  private toPlayerView(meta: RoomMeta, id: string, displayName: string): RoomPlayerView {
    return {
      id,
      displayName,
      ready: meta.ready.get(id) ?? false,
      connected: (meta.connections.get(id)?.size ?? 0) > 0,
    };
  }
}
