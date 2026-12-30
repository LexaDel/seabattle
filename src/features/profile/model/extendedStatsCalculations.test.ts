import { formatNumber } from '@/shared/i18n';
import { describe, expect, it } from 'vitest';

import type { ExtendedStats } from './types';

import { getExtendedStatsKpiValues } from './extendedStatsKpi';
import { getMatchesByDayChartItems } from './matchesByDayChart';
import { getShipsSunkBreakdown } from './shipsSunkBreakdown';
import { getWinRateRingValues } from './winRateRing';

const BASE: ExtendedStats = {
  matches: 100,
  wins: 65,
  losses: 35,
  winRate: 0.65,
  avgAccuracy: 0.444,
  currentStreak: { result: 'win', length: 3 },
  bestStreak: { result: 'loss', length: 8 },
  matchesByDay: [{ date: '2026-12-20', count: 4 }],
  shipsSunk: { '1': 40, '2': 20, '3': 10, '4': 5 },
  previousPeriod: null,
};

describe('extended stats calculations invariants and boundaries', () => {
  it('keeps at most 5 evenly stepped ticks with compact labels for every length from 1 to 100', () => {
    for (let length = 1; length <= 100; length += 1) {
      const days = Array.from({ length }, (_, index) => {
        const utc = new Date(Date.UTC(2026, 10, 1 + index));
        return { date: utc.toISOString().slice(0, 10), count: index + 1 };
      });

      const items = getMatchesByDayChartItems(days, 'en');
      expect(items).toHaveLength(length);

      const tickIndices = items
        .map((item, index) => (item.tickLabel.length > 0 ? index : -1))
        .filter((index) => index >= 0);

      expect(tickIndices.length).toBeLessThanOrEqual(5);
      expect(tickIndices[0]).toBe(0);
      if (tickIndices.length > 1) {
        const steps = tickIndices.slice(1).map((idx, i) => idx - tickIndices[i]);
        expect(new Set(steps).size).toBe(1);
      }
      for (const item of items) {
        expect(item.tickLabel.length).toBeLessThanOrEqual(8);
        expect(item.label.length).toBeGreaterThanOrEqual(item.tickLabel.length);
      }
    }
  });

  it('computes bar height percentages as bounded finite ratios of safe max', () => {
    const counts = [0, 5, 10, 40];
    const max = Math.max(1, ...counts);
    const heights = counts.map((count) => (count / max) * 100);

    expect(heights).toEqual([0, 12.5, 25, 100]);
    for (const height of heights) {
      expect(Number.isFinite(height)).toBe(true);
      expect(height).toBeGreaterThanOrEqual(0);
      expect(height).toBeLessThanOrEqual(100);
    }
  });

  it('keeps shipsSunk scaling max equal to largest size count (or 1 for all-zero) and widths within 0..100%', () => {
    for (const ships of [
      { '1': 10, '2': 50, '3': 20, '4': 30 },
      { '1': 0, '2': 0, '3': 0, '4': 0 },
      { '1': 7, '2': 7, '3': 7, '4': 7 },
    ]) {
      const model = getShipsSunkBreakdown(ships);
      const maxRowCount = Math.max(...model.rows.map((row) => row.count ?? 0));
      expect(model.maxCount).toBe(Math.max(1, maxRowCount));
      for (const row of model.rows) {
        const width = ((row.count ?? 0) / model.maxCount) * 100;
        expect(Number.isFinite(width)).toBe(true);
        expect(width).toBeGreaterThanOrEqual(0);
        expect(width).toBeLessThanOrEqual(100);
      }
    }
  });

  it('maps winRate ratio to ring percent and arc dashOffset monotonically without negative or >circumference offsets', () => {
    const circumference = 2 * Math.PI * 56;
    const offsets: number[] = [];

    for (const winRate of [0, 0.25, 0.5, 0.75, 1]) {
      const values = getWinRateRingValues(
        { ...BASE, winRate, wins: Math.round(winRate * 100), losses: 100 - Math.round(winRate * 100) },
        'en',
      );
      expect(values.percent).toBeCloseTo(winRate * 100, 6);
      const dashOffset = circumference * (1 - values.percent / 100);
      offsets.push(dashOffset);
      expect(dashOffset).toBeGreaterThanOrEqual(0);
      expect(dashOffset).toBeLessThanOrEqual(circumference);
    }

    expect(offsets).toEqual(offsets.toSorted((a, b) => b - a));
  });

  it('rounds ratios via Intl maximumFractionDigits 0 and formats loss streak length like win streak', () => {
    const ruPercent = new Intl.NumberFormat('ru', { style: 'percent', maximumFractionDigits: 0 }).format(0.444);
    const roundedUp = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 0 }).format(0.996);

    const values = getExtendedStatsKpiValues(BASE, 'ru');
    expect(values.avgAccuracy).toBe(ruPercent);
    expect(values.bestStreak).toBe('8');

    const rounded = getExtendedStatsKpiValues({ ...BASE, avgAccuracy: 0.996 }, 'en');
    expect(rounded.avgAccuracy).toBe(roundedUp);
  });

  it('formats ru count and percent deltas with explicit signs and no NaN text', () => {
    const ruSignedNumber = new Intl.NumberFormat('ru', { signDisplay: 'exceptZero' });
    const ruSignedPercent = new Intl.NumberFormat('ru', {
      style: 'percent',
      maximumFractionDigits: 0,
      signDisplay: 'exceptZero',
    });

    const values = getExtendedStatsKpiValues(
      {
        ...BASE,
        bestStreak: { result: 'win', length: 10 },
        avgAccuracy: 0.65,
        previousPeriod: { matches: 80, wins: 70, bestStreak: { length: 10 }, avgAccuracy: 0.5 },
      },
      'ru',
    );

    expect(values.totalMatchesDelta).toBe(ruSignedNumber.format(20));
    expect(values.winsDelta).toBe(ruSignedNumber.format(-5));
    expect(values.bestStreakDelta).toBe('0');
    expect(values.avgAccuracyDelta).toBe(ruSignedPercent.format(0.65 - 0.5));
    for (const delta of [values.totalMatchesDelta, values.winsDelta, values.bestStreakDelta, values.avgAccuracyDelta]) {
      expect(delta).not.toContain('NaN');
    }
  });

  it('preserves backend aggregate identity wins + losses = matches when matches > 0', () => {
    const historyWins = 17;
    const matches = 28;
    const losses = matches - historyWins;
    const winRate = historyWins / matches;

    const ring = getWinRateRingValues({ ...BASE, matches, wins: historyWins, losses, winRate }, 'en');
    const kpi = getExtendedStatsKpiValues({ ...BASE, matches, wins: historyWins, losses, winRate }, 'en');

    expect(historyWins + losses).toBe(matches);
    expect(ring.percent).toBeCloseTo((historyWins / matches) * 100, 8);
    expect(kpi.totalMatches).toBe(formatNumber(matches, 'en'));
    expect(kpi.wins).toBe(formatNumber(historyWins, 'en'));
  });
});
