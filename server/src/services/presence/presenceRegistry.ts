// Tracks active Socket.IO connections per user (multi-tab aware).
// Grace-period handling and presence push notifications are added by the next stage 4 step;
// presenceMode = INVISIBLE is applied by readers (e.g. friends list) when computing visible online.
export class PresenceRegistry {
  private readonly socketIdsByUser = new Map<string, Set<string>>();

  addSocket(userId: string, socketId: string): void {
    const existing = this.socketIdsByUser.get(userId);

    if (existing) {
      existing.add(socketId);
      return;
    }

    this.socketIdsByUser.set(userId, new Set([socketId]));
  }

  removeSocket(userId: string, socketId: string): void {
    const existing = this.socketIdsByUser.get(userId);

    if (!existing) {
      return;
    }

    existing.delete(socketId);

    if (existing.size === 0) {
      this.socketIdsByUser.delete(userId);
    }
  }

  hasActiveSocket(userId: string): boolean {
    return this.activeSocketCount(userId) > 0;
  }

  activeSocketCount(userId: string): number {
    return this.socketIdsByUser.get(userId)?.size ?? 0;
  }

  clear(): void {
    this.socketIdsByUser.clear();
  }
}

export const presenceRegistry = new PresenceRegistry();
