import { describe, expect, it, vi } from 'vitest';

import { getFallbackMessages, loadMessages } from './messages';

describe('i18n messages', () => {
  it('returns bundled ru fallback messages', () => {
    expect(getFallbackMessages()['app.brand']).toBe('Морской бой');
  });

  it('loads ru and en locale messages', async () => {
    await expect(loadMessages('ru')).resolves.toMatchObject({ 'app.brand': 'Морской бой' });
    await expect(loadMessages('en')).resolves.toMatchObject({ 'app.brand': 'Battleship' });
  });
});