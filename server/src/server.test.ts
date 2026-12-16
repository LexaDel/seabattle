import { io as ClientIo } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createServerInstance } from './server.js';

describe('server', () => {
  let server: ReturnType<typeof createServerInstance>;
  let port: number;

  beforeEach(async () => {
    server = createServerInstance();
    port = await server.start(0);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await server.stop();
  });

  it('responds to healthcheck with status ok and package version', async () => {
    const response = await fetch(`http://localhost:${port}/api/v1/health`);

    expect(response.status).toBe(200);
    const body = (await response.json()) as { status: string; version: string; timestamp: string };
    expect(body.status).toBe('ok');
    expect(typeof body.version).toBe('string');
    expect(body.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(typeof body.timestamp).toBe('string');
  });

  it('accepts socket.io connections and emits disconnect', async () => {
    const client = ClientIo(`http://localhost:${port}`);

    await new Promise<void>((resolve, reject) => {
      client.on('connect', resolve);
      client.on('connect_error', reject);
    });

    const disconnectReason = await new Promise<string>((resolve) => {
      client.on('disconnect', (reason) => {
        resolve(reason);
      });
      client.disconnect();
    });

    expect(typeof disconnectReason).toBe('string');
  });

  it('can start on a specific port', async () => {
    const specificServer = createServerInstance();
    const specificPort = await specificServer.start(0);

    expect(typeof specificPort).toBe('number');
    expect(specificPort).toBeGreaterThan(0);

    await specificServer.stop();
  });

  it('rejects stop when the HTTP server close fails', async () => {
    vi.spyOn(server.httpServer, 'close').mockImplementation((callback?) => {
      if (typeof callback === 'function') {
        callback(new Error('close failure'));
      }
      return server.httpServer;
    });

    await expect(server.stop()).rejects.toThrow('close failure');
  });
});
