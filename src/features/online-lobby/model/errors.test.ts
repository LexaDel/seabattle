import {
  API_NETWORK_ERROR_MESSAGE,
  ApiError,
  SOCKET_DEFAULT_ERROR_MESSAGE,
  SOCKET_TIMEOUT_MESSAGE,
} from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { describe, expect, it } from 'vitest';

import { getOnlineLobbyErrorMessage } from './errors';

describe('getOnlineLobbyErrorMessage', () => {
  it('maps known room errors to message keys', () => {
    expect(getOnlineLobbyErrorMessage(new Error('Room not found'))).toBe('online.error.roomNotFound');
    expect(getOnlineLobbyErrorMessage(new Error('Room is full'))).toBe('online.error.roomFull');
  });

  it('maps known placement errors to message keys', () => {
    expect(getOnlineLobbyErrorMessage(new Error('Placement phase is not active'))).toBe(
      'online.error.placementNotActive',
    );
    expect(getOnlineLobbyErrorMessage(new Error('Placement has already been submitted'))).toBe(
      'online.error.placementAlreadySubmitted',
    );
    expect(getOnlineLobbyErrorMessage(new Error('Fleet must contain exactly 10 ships'))).toBe('online.error.fleetSize');
    expect(getOnlineLobbyErrorMessage(new Error('Invalid placement: diagonal touch at (0,0) and (1,1)'))).toBe(
      'online.error.invalidPlacement',
    );
    expect(getOnlineLobbyErrorMessage(new Error('Unknown ship id: 10'))).toBe('online.error.unknownShip');
    expect(getOnlineLobbyErrorMessage(new Error('Duplicate ship id: 2'))).toBe('online.error.duplicateShip');
  });

  it('maps transport fallback messages to localized keys', () => {
    expect(getOnlineLobbyErrorMessage(new Error(API_NETWORK_ERROR_MESSAGE))).toBe('online.error.connection');
    expect(getOnlineLobbyErrorMessage(new Error(SOCKET_TIMEOUT_MESSAGE))).toBe('online.error.connection');
    expect(getOnlineLobbyErrorMessage(new Error(SOCKET_DEFAULT_ERROR_MESSAGE))).toBe('online.error.generic');
  });

  it('maps stable codes independently of the server message', () => {
    expect(getOnlineLobbyErrorMessage(new ApiError('Failed to fetch', 0, ERROR_CODES.NETWORK_ERROR))).toBe(
      'online.error.connection',
    );
    expect(getOnlineLobbyErrorMessage(new ApiError('Token expired', 401, ERROR_CODES.UNAUTHORIZED))).toBe(
      'online.error.unauthorized',
    );
    expect(getOnlineLobbyErrorMessage(new ApiError('Forbidden', 403, ERROR_CODES.EMAIL_NOT_VERIFIED))).toBe(
      'online.error.verificationRequired',
    );
    expect(getOnlineLobbyErrorMessage({ code: ERROR_CODES.NETWORK_ERROR })).toBe('online.error.generic');
  });

  it('maps Socket.IO handshake errors from their nested error code', () => {
    expect(
      getOnlineLobbyErrorMessage(
        Object.assign(new Error('Handshake failed'), { data: { code: ERROR_CODES.UNAUTHORIZED } }),
      ),
    ).toBe('online.error.unauthorized');
    expect(
      getOnlineLobbyErrorMessage(
        Object.assign(new Error('Handshake failed'), { data: { code: ERROR_CODES.EMAIL_NOT_VERIFIED } }),
      ),
    ).toBe('online.error.verificationRequired');
  });

  it('falls back to a generic message key', () => {
    expect(getOnlineLobbyErrorMessage(new Error('Some new backend error'))).toBe('online.error.generic');
    expect(getOnlineLobbyErrorMessage(null)).toBe('online.error.generic');
  });
});
