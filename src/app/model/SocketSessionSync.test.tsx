import type { AuthStatus, AuthTokens, AuthUser } from '@/features/auth';
import type { FakeSocket } from '@/test/socketTestUtils';

import { socketSessionManager } from '@/shared/api';
import { TEST_NEW_TOKENS, TEST_TOKENS, TEST_USER } from '@/test/authTestUtils';
import { FakeSocket as FakeSocketClass } from '@/test/socketTestUtils';
import { render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SocketSessionSync } from './SocketSessionSync';

const socketApi = vi.hoisted(() => ({
  createSocket: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  status: 'authenticated' as AuthStatus,
  user: null as AuthUser | null,
  tokens: null as AuthTokens | null,
}));

vi.mock('../../shared/api/socket', () => socketApi);
vi.mock('../../features/auth/model/useAuth', () => ({
  useAuth: () => ({ status: authState.status, user: authState.user }),
}));
vi.mock('../../features/auth/model/useAuthTokens', () => ({
  useAuthTokens: () => ({ tokens: authState.tokens }),
}));

describe('SocketSessionSync', () => {
  let sockets: FakeSocket[];

  beforeEach(() => {
    vi.resetAllMocks();
    socketSessionManager.setSession(null, null);
    sockets = [];
    socketApi.createSocket.mockImplementation((accessToken: string) => {
      const socket = new FakeSocketClass(accessToken);
      sockets.push(socket);
      return socket.asSocket();
    });
    authState.status = 'authenticated';
    authState.user = TEST_USER;
    authState.tokens = TEST_TOKENS;
  });

  it('renders children and connects a single verified authenticated session in StrictMode', () => {
    render(
      <StrictMode>
        <SocketSessionSync>
          <span>protected content</span>
        </SocketSessionSync>
      </StrictMode>,
    );

    expect(screen.getByText('protected content')).toBeTruthy();
    expect(socketApi.createSocket).toHaveBeenCalledTimes(1);
    expect(socketApi.createSocket).toHaveBeenCalledWith(TEST_TOKENS.accessToken);
    expect(sockets[0].connect).toHaveBeenCalledTimes(1);
    expect(sockets[0].disconnect).not.toHaveBeenCalled();
    expect(socketSessionManager.getSnapshot()).toMatchObject({ socket: sockets[0], status: 'online' });
  });

  it('does not connect while loading, unverified, or logged out', () => {
    authState.status = 'loading';
    authState.user = null;
    const { rerender } = render(<SocketSessionSync>loading</SocketSessionSync>);
    expect(socketApi.createSocket).not.toHaveBeenCalled();

    authState.status = 'authenticated';
    authState.user = { ...TEST_USER, emailVerified: false };
    rerender(<SocketSessionSync>unverified</SocketSessionSync>);
    expect(socketApi.createSocket).not.toHaveBeenCalled();

    authState.status = 'guest';
    authState.user = null;
    authState.tokens = null;
    rerender(<SocketSessionSync>guest</SocketSessionSync>);
    expect(socketApi.createSocket).not.toHaveBeenCalled();
    expect(socketSessionManager.getSnapshot().socket).toBeNull();
  });

  it('reconnects with a refreshed token on the same socket', () => {
    const { rerender } = render(<SocketSessionSync>content</SocketSessionSync>);
    const socket = sockets[0];

    authState.tokens = TEST_NEW_TOKENS;
    rerender(<SocketSessionSync>content</SocketSessionSync>);

    expect(socketApi.createSocket).toHaveBeenCalledTimes(1);
    expect(socket.auth).toEqual({ token: TEST_NEW_TOKENS.accessToken });
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
    expect(socket.connect).toHaveBeenCalledTimes(2);
    expect(socketSessionManager.getSnapshot().status).toBe('online');
  });

  it('creates a fresh socket for another user and closes it on logout', () => {
    const { rerender } = render(<SocketSessionSync>content</SocketSessionSync>);
    const firstSocket = sockets[0];

    const nextUser = { ...TEST_USER, id: 'user-2', displayName: 'Bob' };
    const nextTokens = { ...TEST_NEW_TOKENS, accessToken: 'token-user-2', refreshToken: 'refresh-user-2' };
    authState.user = nextUser;
    authState.tokens = nextTokens;
    rerender(<SocketSessionSync>content</SocketSessionSync>);

    expect(socketApi.createSocket).toHaveBeenCalledTimes(2);
    expect(socketApi.createSocket).toHaveBeenLastCalledWith('token-user-2');
    expect(firstSocket.removeAllListeners).toHaveBeenCalledTimes(1);
    expect(firstSocket.disconnect).toHaveBeenCalledTimes(1);
    expect(socketSessionManager.getSnapshot().socket).toBe(sockets[1]);

    authState.status = 'guest';
    authState.user = null;
    authState.tokens = null;
    rerender(<SocketSessionSync>content</SocketSessionSync>);

    expect(sockets[1].removeAllListeners).toHaveBeenCalledTimes(1);
    expect(sockets[1].disconnect).toHaveBeenCalledTimes(1);
    expect(socketSessionManager.getSnapshot().socket).toBeNull();
  });

  it('ignores revoked verification status before logout', () => {
    const { rerender } = render(<SocketSessionSync>content</SocketSessionSync>);
    const socket = sockets[0];

    authState.user = { ...TEST_USER, emailVerified: false };
    rerender(<SocketSessionSync>content</SocketSessionSync>);

    expect(socket.removeAllListeners).toHaveBeenCalledTimes(1);
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
    expect(socketSessionManager.getSnapshot().socket).toBeNull();
  });
});
