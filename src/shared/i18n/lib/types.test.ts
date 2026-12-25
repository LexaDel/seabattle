import type { MessageKey, RichTranslate, Translate } from '@/shared/i18n';

import { describe, expect, it } from 'vitest';

function checkI18nTypes(t: Translate, rich: RichTranslate) {
  t('app.brand');
  t('game.ships.nameN', { size: 4 });
  rich('game.setup.handoff.description', { active: 'Alice', next: 'Bob' });
  // @ts-expect-error unknown key must not be accepted
  t('game.ships.unknown');
  // @ts-expect-error rich calls also validate message keys
  rich('game.ships.unknown');
  // @ts-expect-error message values must be primitives
  t('game.ships.nameN', { size: { nested: true } });
}

describe('i18n public type safety', () => {
  it('rejects unknown message keys and invalid message values at compile time', () => {
    const key: MessageKey = 'app.brand';

    expect(typeof checkI18nTypes).toBe('function');
    expect(key).toBe('app.brand');
  });
});
