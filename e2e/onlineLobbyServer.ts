import type { Page } from '@playwright/test';
import type { RoomView, SocketAck } from '@seabattle/game-protocol';

import { createServer } from 'node:http';
import { Server } from 'socket.io';

import { LOBBY_GUEST, LOBBY_HOST } from '../src/test/onlineLobbyTestUtils';

const PORT = 3001;
const STORAGE_KEY = 'seabattle.auth.tokens';
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,content-type,accept',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
};

export const ONLINE_HOST = {
  id: 'user-1',
  email: 'alice@example.com',
  displayName: 'Alice',
  emailVerified: true,
};

export const ONLINE_GUEST = {
  id: 'user-2',
  email: 'bob@example.com',
  displayName: 'Bob',
  emailVerified: true,
};

type User = typeof ONLINE_HOST;
type Ack = (response: SocketAck<RoomView>) => void;

export async function seedOnlineUser(page: Page, user: User): Promise<void> {
  await page.addInitScript(
    ({ key, tokens }) => {
      window.localStorage.setItem(key, JSON.stringify(tokens));
    },
    {
      key: STORAGE_KEY,
      tokens: { accessToken: user.id, refreshToken: `refresh-${user.id}` },
    },
  );

  await page.route('http://localhost:3001/api/v1/auth/me', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    await route.fulfill({
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: true, data: user }),
    });
  });
}

export async function startOnlineLobbyServer(): Promise<{ close: () => Promise<void> }> {
  const httpServer = createServer();
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });
  let view = createRoomView([LOBBY_HOST]);

  io.use((socket, next) => {
    const token = socket.handshake.auth.token;

    if (token !== ONLINE_HOST.id && token !== ONLINE_GUEST.id) {
      next(new Error('Unauthorized'));
      return;
    }

    socket.data.userId = token;
    next();
  });

  io.on('connection', (socket) => {
    socket.on('room:create', (_payload: unknown, ack: Ack) => {
      view = createRoomView([LOBBY_HOST]);
      socket.join(view.roomCode);
      ack({ success: true, data: view });
      io.to(view.roomCode).emit('room:state', view);
    });

    socket.on('room:join', (payload: { roomCode: string }, ack: Ack) => {
      if (payload.roomCode !== view.roomCode) {
        ack({ success: false, message: 'Room not found' });
        return;
      }

      view = createRoomView([LOBBY_HOST, LOBBY_GUEST]);
      socket.join(view.roomCode);
      ack({ success: true, data: view });
      io.to(view.roomCode).emit('room:state', view);
    });

    socket.on('room:ready', (payload: { ready: boolean }, ack: Ack) => {
      view = {
        ...view,
        players: view.players.map((player) =>
          player.id === socket.data.userId ? { ...player, ready: payload.ready } : player,
        ),
      };
      ack({ success: true, data: view });
      io.to(view.roomCode).emit('room:state', view);
    });

    socket.on('room:start', (_payload: unknown, ack: Ack) => {
      view = { ...view, status: 'IN_PROGRESS', startedAt: new Date().toISOString() };
      ack({ success: true, data: view });
      io.to(view.roomCode).emit('room:state', view);
    });

    socket.on('room:reconnect', (_payload: unknown, ack: Ack) => {
      view = {
        ...view,
        players: view.players.map((player) =>
          player.id === socket.data.userId ? { ...player, connected: true } : player,
        ),
      };
      ack({ success: true, data: view });
      io.to(view.roomCode).emit('room:state', view);
    });
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(PORT, '127.0.0.1', () => resolve());
  });

  return {
    close: () =>
      new Promise<void>((resolve) => {
        io.close(() => resolve());
      }),
  };
}

function createRoomView(players: RoomView['players']): RoomView {
  return {
    roomCode: 'ABC23456',
    status: 'PENDING',
    players,
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: null,
    game: null,
  };
}
