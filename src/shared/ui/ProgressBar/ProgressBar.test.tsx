import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ProgressBar } from './ProgressBar';

describe('ProgressBar', () => {
  it('renders progressbar with accessible value text', () => {
    render(<ProgressBar value={72} label="Точность" />);

    const bar = screen.getByRole('progressbar', { name: 'Точность' });
    expect(bar.getAttribute('aria-valuenow')).toBe('72');
    expect(bar.getAttribute('aria-valuemin')).toBe('0');
    expect(bar.getAttribute('aria-valuemax')).toBe('100');
    expect(bar.getAttribute('aria-valuetext')).toBe('72 из 100');
    expect(screen.getByText('72 из 100')).toBeTruthy();
  });

  it('clamps value and supports custom max/color/text', () => {
    render(<ProgressBar value={150} max={200} color="coral" label="Победы" valueText="150 / 200" />);

    const bar = screen.getByRole('progressbar', { name: 'Победы' });
    expect(bar.getAttribute('aria-valuenow')).toBe('150');
    expect(bar.getAttribute('aria-valuemax')).toBe('200');
    expect(bar.getAttribute('aria-valuetext')).toBe('150 / 200');

    const fill = bar.querySelector('.ui-progress__fill') as HTMLElement;
    expect(fill.className).toContain('ui-progress__fill--coral');
    expect(fill.style.width).toBe('75%');
  });

  it('falls back to safe max and clamps negative values', () => {
    render(<ProgressBar value={-5} max={0} label="Пусто" />);

    const bar = screen.getByRole('progressbar', { name: 'Пусто' });
    expect(bar.getAttribute('aria-valuenow')).toBe('0');
    expect(bar.getAttribute('aria-valuemax')).toBe('100');
    expect(bar.getAttribute('aria-valuetext')).toBe('0 из 100');
  });
});
