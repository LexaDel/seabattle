import type { Translate } from '@/shared/i18n';

import { makeMatchSummary } from '@/test/fixtures';
import { describe, expect, it } from 'vitest';

import { getMatchRowView } from './matchRowView';

const t: Translate = (key, values) => {
  if (key === 'history.match.detailsFor') {
    return `${values?.opponent} | ${values?.date}`;
  }

  return key;
};

describe('getMatchRowView', () => {
  it('maps formatted fields, rating tone and details label for a finished win', () => {
    const match = makeMatchSummary();
    const view = getMatchRowView(match, 'ru', t);

    expect(view.id).toBe(match.id);
    expect(view.opponentName).toBe('Адмирал_Х');
    expect(view.finishedAt).toBe(match.finishedAt);
    expect(view.dateText).toBe('17.12, 17:32');
    expect(view.result).toBe('win');
    expect(view.resultLabel).toBe('history.result.win');
    expect(view.forfeitLabel).toBeNull();
    expect(view.shotsText).toBe('34');
    expect(view.accuracyText).toMatch(/44\s*%/);
    expect(view.ratingText).toBe('+16');
    expect(view.ratingTone).toBe('positive');
    expect(view.detailsLabel).toBe(`Адмирал_Х | ${view.dateText}`);
  });

  it('uses placeholders and forfeit label when stats and rating are unavailable', () => {
    const match = makeMatchSummary({
      status: 'FORFEITED',
      result: 'loss',
      shots: 0,
      accuracy: null,
      rating: null,
    });
    const view = getMatchRowView(match, 'ru', t);

    expect(view.resultLabel).toBe('history.result.loss');
    expect(view.forfeitLabel).toBe('history.status.forfeited');
    expect(view.accuracyText).toBe('—');
    expect(view.ratingText).toBe('—');
    expect(view.ratingTone).toBe('neutral');
  });
});
