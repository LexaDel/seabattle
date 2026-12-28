import type { Server as HttpServer } from 'node:http';

import { createServer } from 'node:http';
import { Server as IoServer } from 'socket.io';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { gracefulShutdown, registerShutdownHandlers } from './shutdown.js';

describe('registerShutdownHandlers', () => {
  it('registers SIGTERM/SIGINT listeners and removes only its own listeners on dispose', () => {
    const beforeTerm = process.listenerCount('SIGTERM');
    const beforeInt = process.listenerCount('SIGINT');

    const disposeFirst = registerShutdownHandlers({} as HttpServer, {} as IoServer);
    const disposeSecond = registerShutdownHandlers({} as HttpServer, {} as IoServer);
    expect(process.listenerCount('SIGTERM')).toBe(beforeTerm + 2);
    expect(process.listenerCount('SIGINT')).toBe(beforeInt + 2);

    disposeFirst();
    disposeFirst();
    expect(process.listenerCount('SIGTERM')).toBe(beforeTerm + 1);
    expect(process.listenerCount('SIGINT')).toBe(beforeInt + 1);

    disposeSecond();
    expect(process.listenerCount('SIGTERM')).toBe(beforeTerm);
    expect(process.listenerCount('SIGINT')).toBe(beforeInt);
  });
});

describe('gracefulShutdown', () => {
  let httpServer: ReturnType<typeof createServer>;
  let io: IoServer;

  beforeEach(() => {
    httpServer = createServer();
    io = new IoServer(httpServer);
    httpServer.listen(0);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
    await io.close();
  });

  it('closes Socket.IO and the HTTP server', async () => {
    const ioCloseSpy = vi.spyOn(io, 'close');
    const httpCloseSpy = vi.spyOn(httpServer, 'close').mockImplementation((callback?) => {
      httpServer.closeAllConnections?.();
      if (typeof callback === 'function') {
        callback();
      }
      return httpServer;
    });

    await gracefulShutdown(httpServer, io, 'SIGTERM');

    expect(ioCloseSpy).toHaveBeenCalled();
    expect(httpCloseSpy).toHaveBeenCalled();
  });

  it('continues shutdown when Socket.IO close fails', async () => {
    vi.spyOn(io, 'close').mockImplementation(() => Promise.reject(new Error('io failure')));
    const httpCloseSpy = vi.spyOn(httpServer, 'close').mockImplementation((callback?) => {
      if (typeof callback === 'function') {
        callback();
      }
      return httpServer;
    });

    await gracefulShutdown(httpServer, io, 'SIGTERM');

    expect(httpCloseSpy).toHaveBeenCalled();
  });

  it('sets exit code when HTTP server close fails', async () => {
    vi.spyOn(httpServer, 'close').mockImplementation((callback?) => {
      if (typeof callback === 'function') {
        callback(new Error('http failure'));
      }
      return httpServer;
    });

    await gracefulShutdown(httpServer, io, 'SIGTERM');

    expect(process.exitCode).toBe(1);
    process.exitCode = undefined;
  });

  it('handles an already closed HTTP server gracefully', async () => {
    httpServer.close();
    await new Promise<void>((resolve) => {
      httpServer.on('close', resolve);
    });

    await gracefulShutdown(httpServer, io, 'SIGINT');

    expect(process.exitCode).toBe(1);
    process.exitCode = undefined;
  });
});
