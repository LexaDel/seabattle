import type { Socket } from 'socket.io-client';

import { vi } from 'vitest';

export type FakeSocketHandler = (...args: unknown[]) => void;

export class FakeSocket {
  readonly handlers = new Map<string, Set<FakeSocketHandler>>();
  auth: { token?: string };
  readonly connect = vi.fn(() => {
    this.fire('connect');
  });
  readonly disconnect = vi.fn();
  readonly off = vi.fn((event: string, handler: FakeSocketHandler) => {
    this.handlers.get(event)?.delete(handler);
  });
  readonly removeAllListeners = vi.fn(() => {
    this.handlers.clear();
  });

  constructor(accessToken = '') {
    this.auth = { token: accessToken };
  }

  on(event: string, handler: FakeSocketHandler): this {
    const handlers = this.handlers.get(event) ?? new Set<FakeSocketHandler>();
    handlers.add(handler);
    this.handlers.set(event, handlers);
    return this;
  }

  fire(event: string, ...args: unknown[]): void {
    for (const handler of Array.from(this.handlers.get(event) ?? [])) {
      handler(...args);
    }
  }

  listenerCount(event: string): number {
    return this.handlers.get(event)?.size ?? 0;
  }

  asSocket(): Socket {
    return this as unknown as Socket;
  }
}
