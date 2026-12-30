import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { WinRateRing } from './WinRateRing';

describe('WinRateRing', () => {
  it('renders value, label and legend', () => {
    render(
      <WinRateRing
        percent={57.8}
        label="Винрейт"
        legend={[
          { color: 'var(--accent-cyan-fg)', label: 'Победы — 74' },
          { color: 'var(--accent-coral-fg)', label: 'Поражения — 50' },
        ]}
      />,
    );

    expect(screen.getAllByText('57.8%').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Винрейт').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Победы — 74').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Поражения — 50').length).toBeGreaterThan(0);
    expect(screen.getByRole('table', { name: 'Винрейт', hidden: true })).toBeTruthy();
  });

  it('renders separate legend valueText in visible legend and clean table rows', () => {
    const { container } = render(
      <WinRateRing
        percent={55}
        label="винрейт"
        valueLabel="55 %"
        legend={[
          { color: 'var(--accent-cyan-fg)', label: 'Победы', valueText: '11' },
          { color: 'var(--accent-coral-fg)', label: 'Поражения', valueText: '9' },
        ]}
      />,
    );

    const legendItems = Array.from(container.querySelectorAll('.ui-win-rate-ring__legend-item')).map(
      (node) => node.textContent,
    );
    expect(legendItems).toEqual(['Победы — 11', 'Поражения — 9']);

    const table = screen.getByRole('table', { name: 'винрейт', hidden: true });
    expect(within(table).getByRole('rowheader', { name: 'Победы' })).toBeTruthy();
    expect(within(table).getByRole('rowheader', { name: 'Поражения' })).toBeTruthy();

    const row = within(table).getByRole('rowheader', { name: 'Победы' }).closest('tr') as HTMLTableRowElement;
    expect(within(row).getByText('11')).toBeTruthy();
  });

  it('toggles visible table with accessible expanded state', () => {
    const { container } = render(
      <WinRateRing
        percent={50}
        label="Винрейт"
        legend={[{ color: 'var(--accent-cyan-fg)', label: 'Победы', valueText: '1' }]}
      />,
    );

    const toggle = screen.getByRole('button', { name: 'Показать данные таблицей' });
    const tableId = container.querySelector('table')?.id;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe(tableId);
    expect(container.querySelector('.ui-win-rate-ring__table-viewport')).toBeNull();

    fireEvent.click(toggle);
    const hideButton = screen.getByRole('button', { name: 'Скрыть таблицу данных' });
    expect(hideButton.getAttribute('aria-expanded')).toBe('true');
    const viewport = container.querySelector('.ui-win-rate-ring__table-viewport') as HTMLElement;
    expect(viewport).not.toBeNull();
    expect(viewport.getAttribute('role')).toBe('region');
    expect(viewport.getAttribute('tabindex')).toBe('0');
    expect(viewport.getAttribute('aria-label')).toBe('Винрейт');

    fireEvent.click(hideButton);
    expect(container.querySelector('.ui-win-rate-ring__table-viewport')).toBeNull();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('guards non-finite percent against NaN dash offset', () => {
    const { container } = render(
      <WinRateRing
        percent={Number.NaN}
        label="Винрейт"
        legend={[{ color: 'var(--accent-cyan-fg)', label: 'Победы' }]}
      />,
    );

    const valueCircle = container.querySelector('.ui-win-rate-ring__value') as SVGCircleElement;
    const dashOffset = Number(valueCircle.getAttribute('stroke-dashoffset'));
    expect(Number.isFinite(dashOffset)).toBe(true);
  });
});
