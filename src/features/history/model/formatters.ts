import type { Locale } from '@/shared/i18n';

import { formatDate } from '@/shared/i18n';

import type { RatingTriple } from './types';

export type RatingTone = 'positive' | 'negative' | 'neutral';

export function formatMatchDate(value: string, locale: Locale): string {
  return formatDate(value, locale, {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRatingDelta(delta: number): string {
  if (delta > 0) {
    return `+${delta}`;
  }

  if (delta < 0) {
    return `−${Math.abs(delta)}`;
  }

  return '0';
}

export function getRatingTone(rating: RatingTriple | null): RatingTone {
  if (rating === null || rating.delta === 0) {
    return 'neutral';
  }

  return rating.delta > 0 ? 'positive' : 'negative';
}

function padTwoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatDuration(durationSec: number): string {
  const total = Math.max(0, Math.trunc(durationSec));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  if (hours > 0) {
    return `${hours}:${padTwoDigits(minutes)}:${padTwoDigits(seconds)}`;
  }

  return `${minutes}:${padTwoDigits(seconds)}`;
}
