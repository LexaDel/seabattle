import type { Socket } from 'socket.io-client';

import { createSocket } from '../socket';

export type SocketSessionStatus = 'connecting' | 'online' | 'error';

export interface SocketSessionSnapshot {
  socket: Socket | null;
  status: SocketSessionStatus;
  error: Error | null;
}

type SocketListener = Parameters<Socket['on']>[1];
type SnapshotListener = () => void;

const INITIAL_SNAPSHOT: SocketSessionSnapshot = {
  socket: null,
  status: 'connecting',
  error: null,
};

class SocketSessionManager {
  private socket: Socket | null = null;
  private accessToken: string | null = null;
  private userId: string | null = null;
  private snapshot: SocketSessionSnapshot = INITIAL_SNAPSHOT;
  private readonly snapshotListeners = new Set<SnapshotListener>();
  private readonly eventHandlers = new Map<string, Set<SocketListener>>();

  subscribe = (listener: SnapshotListener): (() => void) => {
    this.snapshotListeners.add(listener);

    return () => {
      this.snapshotListeners.delete(listener);
    };
  };

  getSnapshot = (): SocketSessionSnapshot => this.snapshot;

  setSession = (accessToken: string | null, userId: string | null): void => {
    if (accessToken === null || userId === null) {
      if (this.socket === null && this.accessToken === null && this.userId === null) {
        return;
      }

      this.disposeSocket();
      this.accessToken = null;
      this.userId = null;
      this.updateSnapshot({ socket: null, status: 'connecting', error: null });
      return;
    }

    if (this.socket !== null && this.userId === userId) {
      if (this.accessToken === accessToken) {
        return;
      }

      this.accessToken = accessToken;
      this.socket.auth = { token: accessToken };
      this.updateSnapshot({ status: 'connecting', error: null });
      this.socket.disconnect();
      this.socket.connect();
      return;
    }

    if (this.socket !== null) {
      this.disposeSocket();
    }

    this.accessToken = accessToken;
    this.userId = userId;
    const socket = createSocket(accessToken);
    this.socket = socket;
    this.attachCoreListeners(socket);

    for (const [event, handlers] of this.eventHandlers) {
      for (const handler of handlers) {
        socket.on(event, handler);
      }
    }

    this.updateSnapshot({ socket, status: 'connecting', error: null });
    socket.connect();
  };

  on = (event: string, handler: SocketListener): (() => void) => {
    let handlers = this.eventHandlers.get(event);

    if (handlers === undefined) {
      handlers = new Set<SocketListener>();
      this.eventHandlers.set(event, handlers);
    }

    handlers.add(handler);
    this.socket?.on(event, handler);

    return () => {
      const currentHandlers = this.eventHandlers.get(event);

      if (currentHandlers === undefined || !currentHandlers.delete(handler)) {
        return;
      }

      this.socket?.off(event, handler);

      if (currentHandlers.size === 0) {
        this.eventHandlers.delete(event);
      }
    };
  };

  retry = (): void => {
    if (this.socket === null) {
      return;
    }

    this.updateSnapshot({ status: 'connecting', error: null });
    this.socket.connect();
  };

  private disposeSocket(): void {
    const socket = this.socket;
    this.socket = null;

    if (socket !== null) {
      socket.removeAllListeners();
      socket.disconnect();
    }
  }

  private attachCoreListeners(socket: Socket): void {
    socket.on('connect', () => {
      if (this.socket !== socket) {
        return;
      }

      this.updateSnapshot({ status: 'online', error: null });
    });

    socket.on('disconnect', () => {
      if (this.socket !== socket) {
        return;
      }

      this.updateSnapshot({ status: 'connecting' });
    });

    socket.on('connect_error', (error: Error) => {
      if (this.socket !== socket) {
        return;
      }

      this.updateSnapshot({ status: 'error', error });
    });
  }

  private updateSnapshot(patch: Partial<SocketSessionSnapshot>): void {
    const nextSnapshot: SocketSessionSnapshot = { ...this.snapshot, ...patch };

    if (
      nextSnapshot.socket === this.snapshot.socket &&
      nextSnapshot.status === this.snapshot.status &&
      nextSnapshot.error === this.snapshot.error
    ) {
      return;
    }

    this.snapshot = nextSnapshot;

    for (const listener of Array.from(this.snapshotListeners)) {
      listener();
    }
  }
}

export const socketSessionManager = new SocketSessionManager();
