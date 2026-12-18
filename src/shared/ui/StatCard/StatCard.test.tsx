import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatCard } from './StatCard';

describe('StatCard', () => {
  it('renders label and value', () => {
    render(<StatCard label="Всего матчей" value="128" />);

    expect(screen.getByText('Всего матчей')).toBeTruthy();
    expect(screen.getByText('128')).toBeTruthy();
  });

  it('renders optional delta without color-semantic classes', () => {
    const { container } = render(<StatCard label="Побед" value="74" delta="+12 за месяц" />);

    expect(screen.getByText('+12 за месяц')).toBeTruthy();
    const delta = container.querySelector('.ui-stat-card__delta');
    expect(delta).toBeTruthy();
    expect(delta?.className).toBe('ui-stat-card__delta');
  });
});
