import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BarChart } from './BarChart';

const visibleTooltips = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.ui-bar-chart__bar-wrap--tooltip-visible'));

describe('BarChart', () => {
  it('renders labels and bars in labeled group with accessible table', () => {
    const { container } = render(
      <BarChart
        ariaLabel="Матчи по дням"
        items={[
          { label: '1', value: 3, title: 'Побед: 2, Поражений: 1' },
          { label: '2', value: 1, tone: 'loss', title: 'Побед: 0, Поражений: 1' },
        ]}
      />,
    );

    expect(screen.getByRole('group', { name: 'Матчи по дням' })).toBeTruthy();
    expect(container.querySelectorAll('.ui-bar-chart__label')).toHaveLength(2);
    expect(container.querySelectorAll('.ui-bar-chart__bar')).toHaveLength(2);
    expect(container.querySelector('.ui-bar-chart__bar--loss')).toBeTruthy();
    expect(container.querySelector('table')).toBeTruthy();
    expect(screen.getAllByRole('row').length).toBeGreaterThan(1);
  });

  it('uses explicit max and falls back to numeric value and label for tooltip and aria-label', () => {
    const { container } = render(<BarChart ariaLabel="Тест" max={10} items={[{ label: 'A', value: 0 }]} />);

    const bar = container.querySelector('button.ui-bar-chart__bar') as HTMLButtonElement;
    expect(bar.getAttribute('aria-label')).toBe('A: 0');
    expect(container.querySelector('.ui-bar-chart__tooltip')?.textContent).toBe('0');
  });

  it('toggles between screen-reader table and visible data table with labelHeader and aria attributes', () => {
    const { container } = render(
      <BarChart
        ariaLabel="Матчи по дням"
        labelHeader="Дата"
        items={[
          { label: '15.12.2026', value: 4, title: 'Матчи: 4' },
          { label: '16.12.2026', value: 6, title: 'Матчи: 6' },
        ]}
      />,
    );

    const toggle = screen.getByRole('button', { name: 'Показать данные таблицей' });
    const table = screen.getByRole('table', { hidden: true }) as HTMLTableElement;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe(table.id);
    expect(container.querySelector('.ui-bar-chart__table-viewport')).toBeNull();

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelector('.ui-bar-chart__table-viewport')).not.toBeNull();

    const viewport = container.querySelector('.ui-bar-chart__table-viewport') as HTMLElement;
    expect(viewport.getAttribute('role')).toBe('region');
    expect(viewport.getAttribute('tabindex')).toBe('0');
    expect(viewport.getAttribute('aria-label')).toBe('Матчи по дням');

    const visibleTable = container.querySelector('.ui-bar-chart__table-viewport table') as HTMLTableElement;
    expect(within(visibleTable).getByText('Дата')).toBeTruthy();
    expect(within(visibleTable).getByText('15.12.2026')).toBeTruthy();
    expect(within(visibleTable).getByText('Матчи: 6')).toBeTruthy();

    const hideToggle = screen.getByRole('button', { name: 'Скрыть таблицу данных' });
    fireEvent.click(hideToggle);
    expect(hideToggle.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('.ui-bar-chart__table-viewport')).toBeNull();
  });

  it('omits data table and toggle when items are empty', () => {
    const { container } = render(<BarChart ariaLabel="Пусто" items={[]} />);

    expect(container.querySelector('table')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Показать данные таблицей' })).toBeNull();
  });

  it('never produces NaN or Infinity heights for zero, negative or non-finite max and values', () => {
    const { container, rerender } = render(
      <BarChart
        ariaLabel="Тест"
        max={0}
        items={[
          { label: 'A', value: 0 },
          { label: 'B', value: 0 },
        ]}
      />,
    );

    const getHeights = () =>
      Array.from(container.querySelectorAll('.ui-bar-chart__bar')).map((bar) => (bar as HTMLElement).style.height);

    expect(getHeights()).toEqual(['0%', '0%']);

    rerender(
      <BarChart
        ariaLabel="Тест"
        max={Number.NaN}
        items={[
          { label: 'A', value: 10 },
          { label: 'B', value: Number.NaN },
        ]}
      />,
    );
    expect(getHeights()).toEqual(['100%', '0%']);

    rerender(<BarChart ariaLabel="Тест" max={-4} items={[{ label: 'A', value: -2 }]} />);
    expect(getHeights()).toEqual(['0%']);
  });

  it('renders custom ariaLabel and custom tooltip content without native title attribute', () => {
    const { container } = render(
      <BarChart
        ariaLabel="Дни"
        items={[
          {
            label: '15.12.2026',
            value: 3,
            title: 'Матчи: 3',
            ariaLabel: '15 декабря 2026, Матчи: 3',
            tooltip: (
              <>
                <span>15 декабря</span>
                <span>Матчи: 3</span>
              </>
            ),
          },
          { label: 'B', value: 7 },
        ]}
      />,
    );

    const bars = container.querySelectorAll('button.ui-bar-chart__bar');
    expect(bars).toHaveLength(2);
    expect(bars[0].getAttribute('title')).toBeNull();
    expect(bars[0].getAttribute('aria-label')).toBe('15 декабря 2026, Матчи: 3');
    expect(bars[1].getAttribute('aria-label')).toBe('B: 7');

    const tooltips = container.querySelectorAll('.ui-bar-chart__tooltip');
    expect(tooltips[0].textContent).toBe('15 декабряМатчи: 3');
    expect(tooltips[1].textContent).toBe('7');
  });

  it('supports roving tabindex, arrow/Home/End navigation and Escape dismiss while keeping focus', () => {
    const { container } = render(
      <BarChart
        ariaLabel="Дни"
        items={[
          { label: 'День 1', value: 2, ariaLabel: 'День 1: 2' },
          { label: 'День 2', value: 4, ariaLabel: 'День 2: 4' },
          { label: 'День 3', value: 6, ariaLabel: 'День 3: 6' },
        ]}
      />,
    );

    const group = screen.getByRole('group', { name: 'Дни' });
    const bars = Array.from(container.querySelectorAll('button.ui-bar-chart__bar')) as HTMLButtonElement[];
    expect(bars.map((bar) => bar.tabIndex)).toEqual([0, -1, -1]);

    fireEvent.focusIn(bars[0]);
    expect(visibleTooltips(container)).toHaveLength(1);

    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(bars[1]);
    expect(bars.map((bar) => bar.tabIndex)).toEqual([-1, 0, -1]);
    expect(visibleTooltips(container)).toHaveLength(1);

    fireEvent.keyDown(group, { key: 'End' });
    expect(document.activeElement).toBe(bars[2]);

    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(bars[2]);

    fireEvent.keyDown(group, { key: 'Home' });
    expect(document.activeElement).toBe(bars[0]);

    fireEvent.keyDown(group, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(bars[0]);

    fireEvent.keyDown(group, { key: 'ArrowRight' });
    fireEvent.keyDown(group, { key: 'Escape' });
    expect(visibleTooltips(container)).toHaveLength(0);
    expect(document.activeElement).toBe(bars[1]);

    fireEvent.keyDown(group, { key: 'Tab' });
    expect(document.activeElement).toBe(bars[1]);
  });

  it('handles hover, focus blur and Escape on mouse-leave outside chart', () => {
    const { container } = render(
      <BarChart
        ariaLabel="Дни"
        items={[
          { label: 'A', value: 1 },
          { label: 'B', value: 2 },
        ]}
      />,
    );
    const group = screen.getByRole('group', { name: 'Дни' });
    const bars = container.querySelectorAll('button.ui-bar-chart__bar');

    fireEvent.mouseOver(bars[1]);
    expect(visibleTooltips(container)).toHaveLength(1);

    fireEvent.mouseOver(group);
    expect(visibleTooltips(container)).toHaveLength(1);

    fireEvent.mouseLeave(group);
    expect(visibleTooltips(container)).toHaveLength(0);

    fireEvent.focusIn(bars[0]);
    expect(visibleTooltips(container)).toHaveLength(1);

    fireEvent.focusOut(group, { relatedTarget: bars[1] });
    expect(visibleTooltips(container)).toHaveLength(1);

    fireEvent.focusOut(group, { relatedTarget: null });
    expect(visibleTooltips(container)).toHaveLength(0);
  });

  it('clamps roving tabindex when items shrink and handles empty chart keyboard events', () => {
    const { container, rerender } = render(
      <BarChart
        ariaLabel="Дни"
        items={[
          { label: 'A', value: 1 },
          { label: 'B', value: 2 },
          { label: 'C', value: 3 },
        ]}
      />,
    );
    const group = screen.getByRole('group', { name: 'Дни' });
    fireEvent.keyDown(group, { key: 'End' });

    rerender(
      <BarChart
        ariaLabel="Дни"
        items={[
          { label: 'A', value: 1 },
          { label: 'B', value: 2 },
        ]}
      />,
    );
    const bars = Array.from(container.querySelectorAll('button.ui-bar-chart__bar')) as HTMLButtonElement[];
    expect(bars.map((bar) => bar.tabIndex)).toEqual([-1, 0]);

    rerender(<BarChart ariaLabel="Дни" items={[]} />);
    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(container.querySelectorAll('button.ui-bar-chart__bar')).toHaveLength(0);
  });
});
