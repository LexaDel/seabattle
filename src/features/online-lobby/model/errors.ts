import type { MessageKey } from '@/shared/i18n';

import { API_NETWORK_ERROR_MESSAGE, SOCKET_DEFAULT_ERROR_MESSAGE, SOCKET_TIMEOUT_MESSAGE } from '@/shared/api';
import { ERROR_CODES, extractErrorCode } from '@seabattle/game-protocol';

const KNOWN_ERROR_KEYS: Record<string, MessageKey> = {
  [API_NETWORK_ERROR_MESSAGE]: 'online.error.connection',
  [SOCKET_TIMEOUT_MESSAGE]: 'online.error.connection',
  [SOCKET_DEFAULT_ERROR_MESSAGE]: 'online.error.generic',
  Unauthorized: 'online.error.unauthorized',
  'websocket error': 'online.error.connection',
  'xhr poll error': 'online.error.connection',
  'Email verification is required for online play and statistics': 'online.error.verificationRequired',
  'Room not found': 'online.error.roomNotFound',
  'Room is full': 'online.error.roomFull',
  'Room is not accepting players': 'online.error.roomNotAccepting',
  'Room has expired': 'online.error.roomExpired',
  'Room is closed': 'online.error.roomClosed',
  'Player already has an active game': 'online.error.activeGame',
  'Only the room host can start the game': 'online.error.hostOnlyStart',
  'Both players must be ready': 'online.error.bothReady',
  'Game needs two players': 'online.error.needTwoPlayers',
  'Game has already started': 'online.error.alreadyStarted',
  'Use surrender to leave an active game': 'online.error.surrenderRequired',
  'Player is not a participant of this room': 'online.error.notParticipant',
  'Host left the room': 'online.error.hostLeft',
  'Both players disconnected': 'online.error.bothDisconnected',
  'Reconnect window expired': 'online.error.reconnectExpired',
  'Placement phase is not active': 'online.error.placementNotActive',
  'Placement has already been submitted': 'online.error.placementAlreadySubmitted',
  'Fleet must contain exactly 10 ships': 'online.error.fleetSize',
  'Ships are required': 'online.error.shipsRequired',
  'Ships must be an array': 'online.error.shipsInvalid',
  'Ship ids must be unique': 'online.error.duplicateShip',
  'Ship orientation must be horizontal or vertical': 'online.error.invalidOrientation',
  'Coordinates must be integers from 0 to 9': 'online.error.outOfBounds',
  'Ship id must be an integer from 0 to 9': 'online.error.unknownShip',
};

const MESSAGE_PATTERNS: { pattern: RegExp; key: MessageKey }[] = [
  { pattern: /^Unknown ship id: \d+$/, key: 'online.error.unknownShip' },
  { pattern: /^Duplicate ship id: \d+$/, key: 'online.error.duplicateShip' },
  {
    pattern: /^Ship \d+ must have \d+ cells? but has \d+$/,
    key: 'online.error.invalidPlacement',
  },
  { pattern: /^Ship \d+ \(\d+ cells\) is out of bounds at \(/, key: 'online.error.outOfBounds' },
  { pattern: /^Ships? \d+.*(overlap|touch)/, key: 'online.error.invalidPlacement' },
  { pattern: /^Invalid placement/, key: 'online.error.invalidPlacement' },
];

function getErrorKey(message: string): MessageKey | null {
  const known = KNOWN_ERROR_KEYS[message];
  if (known !== undefined) {
    return known;
  }

  for (const { pattern, key } of MESSAGE_PATTERNS) {
    if (pattern.test(message)) {
      return key;
    }
  }

  return null;
}

export function getOnlineLobbyErrorMessage(error: unknown): MessageKey {
  if (error instanceof Error) {
    const code = extractErrorCode(error);

    if (code === ERROR_CODES.NETWORK_ERROR) {
      return 'online.error.connection';
    }

    if (code === ERROR_CODES.UNAUTHORIZED) {
      return 'online.error.unauthorized';
    }

    if (code === ERROR_CODES.EMAIL_NOT_VERIFIED) {
      return 'online.error.verificationRequired';
    }

    const key = getErrorKey(error.message);
    if (key !== null) {
      return key;
    }
  }

  return 'online.error.generic';
}
