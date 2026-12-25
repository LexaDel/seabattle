import type { SocketAck } from '@seabattle/game-protocol';

import { io, type Socket } from 'socket.io-client';

declare global {
  interface Window {
    seabattleWsUrl?: string;
  }
}

const WS_URL = (window.seabattleWsUrl ?? process.env.WS_URL ?? 'ws://localhost:3001').replace(/\/$/, '');
const ACK_TIMEOUT_MS = 10_000;

export const SOCKET_TIMEOUT_MESSAGE = 'Server did not respond. Please try again.';
export const SOCKET_DEFAULT_ERROR_MESSAGE = 'Action failed.';

export function createSocket(accessToken: string): Socket {
  return io(WS_URL, {
    auth: { token: accessToken },
    autoConnect: false,
    transports: ['websocket'],
    reconnection: true,
  });
}

export function emitWithAck<T>(socket: Socket, event: string, payload?: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    socket.timeout(ACK_TIMEOUT_MS).emit(event, payload, (timeoutError: Error | null, response?: SocketAck<T>) => {
      if (timeoutError !== null) {
        reject(new Error(SOCKET_TIMEOUT_MESSAGE));
        return;
      }

      if (response?.success === true) {
        resolve(response.data);
        return;
      }

      reject(new Error(response?.message ?? SOCKET_DEFAULT_ERROR_MESSAGE));
    });
  });
}
