import { describe, expect, it } from 'vitest';

import { PresenceRegistry } from './presenceRegistry.js';

describe('PresenceRegistry', () => {
  it('tracks multiple tabs per user and clears when the last socket disconnects', () => {
    const registry = new PresenceRegistry();

    expect(registry.hasActiveSocket('u1')).toBe(false);
    expect(registry.activeSocketCount('u1')).toBe(0);

    registry.addSocket('u1', 's1');
    registry.addSocket('u1', 's2');
    registry.addSocket('u1', 's2');

    expect(registry.activeSocketCount('u1')).toBe(2);
    expect(registry.hasActiveSocket('u1')).toBe(true);

    registry.removeSocket('u1', 's2');
    expect(registry.hasActiveSocket('u1')).toBe(true);
    expect(registry.activeSocketCount('u1')).toBe(1);

    registry.removeSocket('u1', 's1');
    expect(registry.hasActiveSocket('u1')).toBe(false);
    expect(registry.activeSocketCount('u1')).toBe(0);
  });

  it('ignores removing unknown sockets and supports clear', () => {
    const registry = new PresenceRegistry();

    registry.removeSocket('missing-user', 'missing-socket');
    registry.addSocket('u1', 's1');
    registry.removeSocket('u1', 'unknown-socket');
    expect(registry.activeSocketCount('u1')).toBe(1);

    registry.clear();
    expect(registry.hasActiveSocket('u1')).toBe(false);
  });
});
