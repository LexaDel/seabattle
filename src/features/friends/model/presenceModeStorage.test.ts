import { beforeEach, describe, expect, it } from 'vitest';

import { loadPresenceMode, savePresenceMode } from './presenceModeStorage';

describe('presenceModeStorage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('loads the saved mode for a user', () => {
    savePresenceMode('user-1', 'INVISIBLE');

    expect(window.localStorage.getItem('seabattle.presence-mode.user-1')).toBe('INVISIBLE');
    expect(loadPresenceMode('user-1')).toBe('INVISIBLE');
  });

  it('falls back to auto for missing, invalid or empty user data', () => {
    window.localStorage.setItem('seabattle.presence-mode.user-1', 'UNKNOWN');

    expect(loadPresenceMode('user-1')).toBe('AUTO');
    expect(loadPresenceMode('user-2')).toBe('AUTO');
    expect(loadPresenceMode('')).toBe('AUTO');
    savePresenceMode('', 'INVISIBLE');
    expect(window.localStorage.length).toBe(1);
  });
});
