import { ApiError } from '../../utils/ApiError.js';
import { assertParticipant, type RoomMeta, type SocketMembership } from './room.model.js';

export class RoomStore {
  private readonly rooms = new Map<string, RoomMeta>();
  private readonly socketMemberships = new Map<string, SocketMembership>();

  get(roomCode: string): RoomMeta | undefined {
    return this.rooms.get(roomCode);
  }

  set(roomCode: string, meta: RoomMeta): void {
    this.rooms.set(roomCode, meta);
  }

  remove(roomCode: string): void {
    this.rooms.delete(roomCode);

    for (const [socketId, membership] of this.socketMemberships) {
      if (membership.roomCode === roomCode) {
        this.socketMemberships.delete(socketId);
      }
    }
  }

  entries(): IterableIterator<[string, RoomMeta]> {
    return this.rooms.entries();
  }

  values(): IterableIterator<RoomMeta> {
    return this.rooms.values();
  }

  attach(meta: RoomMeta, userId: string, socketId: string): void {
    assertParticipant(meta.game, userId);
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

  detach(socketId: string): void {
    this.disconnect(socketId);
  }

  disconnect(socketId: string): { roomCode: string; userId: string; meta: RoomMeta } | null {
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

    return { roomCode: membership.roomCode, userId: membership.userId, meta };
  }
}
