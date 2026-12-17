const ROOM_CODE_KEY = 'seabattle.online.roomCode';

export function loadRoomCode(): string | null {
  try {
    return window.sessionStorage.getItem(ROOM_CODE_KEY);
  } catch {
    return null;
  }
}

export function saveRoomCode(roomCode: string): void {
  try {
    window.sessionStorage.setItem(ROOM_CODE_KEY, roomCode);
  } catch {
    // Reconnect still works in memory when sessionStorage is unavailable.
  }
}

export function clearRoomCode(): void {
  try {
    window.sessionStorage.removeItem(ROOM_CODE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
