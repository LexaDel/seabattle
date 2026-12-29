import { SOCKET_TIMEOUT_MESSAGE, SocketRequestError, socketSessionManager } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';

export function getBattleInviteSocket() {
  const socket = socketSessionManager.getSnapshot().socket;
  if (socket === null) {
    throw new SocketRequestError(SOCKET_TIMEOUT_MESSAGE, ERROR_CODES.NETWORK_ERROR);
  }
  return socket;
}
