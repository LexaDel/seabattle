import { describe, expect, it } from 'vitest';

import { KeyedMutex } from './inviteLocks.js';

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 5));

describe('KeyedMutex', () => {
  it('serializes tasks for the same key and runs different keys concurrently, cleaning up after completion', async () => {
    const mutex = new KeyedMutex();
    const order: string[] = [];
    let activeSameKey = 0;
    let maxActiveSameKey = 0;

    const makeTask = (name: string, sameKeyGroup: boolean) => async () => {
      if (sameKeyGroup) {
        activeSameKey += 1;
        maxActiveSameKey = Math.max(maxActiveSameKey, activeSameKey);
      }
      await tick();
      order.push(name);
      if (sameKeyGroup) {
        activeSameKey -= 1;
      }
      return name;
    };

    const results = await Promise.all([
      mutex.runExclusive('a', makeTask('a1', true)),
      mutex.runExclusive('a', makeTask('a2', true)),
      mutex.runExclusive('a', makeTask('a3', true)),
      mutex.runExclusive('b', makeTask('b1', false)),
    ]);

    expect(maxActiveSameKey).toBe(1);
    expect(order.filter((name) => name.startsWith('a'))).toEqual(['a1', 'a2', 'a3']);
    expect(order[0]).toBe('a1');
    expect(results).toEqual(['a1', 'a2', 'a3', 'b1']);
    expect(mutex.size()).toBe(0);
  });

  it('continues running subsequent tasks even when a previous task rejects', async () => {
    const mutex = new KeyedMutex();

    const first = mutex.runExclusive('k', async () => {
      await tick();
      throw new Error('boom');
    });
    const second = mutex.runExclusive('k', async () => 'ok');

    await expect(first).rejects.toThrow('boom');
    await expect(second).resolves.toBe('ok');
    expect(mutex.size()).toBe(0);
  });
});
