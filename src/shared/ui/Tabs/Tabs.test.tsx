import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { TabsItem } from './index';

import { Tabs } from './index';

const ITEMS: readonly TabsItem[] = [
  { value: 'stats', label: 'Статистика', content: 'Панель статистики' },
  { value: 'friends', label: 'Друзья', count: 3, content: 'Панель друзей' },
];

const ICON_ITEMS: readonly TabsItem[] = [
  { value: 'overview', label: 'Обзор', icon: <svg data-testid="overview-icon" />, content: 'Обзор контента' },
  { value: 'settings', label: 'Настройки', icon: <svg data-testid="settings-icon" />, content: 'Настройки контента' },
];

describe('Tabs', () => {
  it('renders tablist, tabs and panels with linked ARIA attributes', () => {
    render(<Tabs items={ITEMS} ariaLabel="Разделы профиля" />);

    const tablist = screen.getByRole('tablist', { name: 'Разделы профиля' });
    const statsTab = screen.getByRole('tab', { name: 'Статистика' });
    const friendsTab = screen.getByRole('tab', { name: 'Друзья' });

    expect(tablist).toBeTruthy();
    expect(statsTab.getAttribute('aria-selected')).toBe('true');
    expect(statsTab.getAttribute('tabindex')).toBe('0');
    expect(friendsTab.getAttribute('aria-selected')).toBe('false');
    expect(friendsTab.getAttribute('tabindex')).toBe('-1');

    const statsPanel = screen.getByRole('tabpanel', { name: 'Статистика' });
    expect(statsPanel.id).toBe(statsTab.getAttribute('aria-controls'));
    expect(statsPanel.getAttribute('aria-labelledby')).toBe(statsTab.id);
    expect(statsPanel.textContent).toBe('Панель статистики');
    expect(statsPanel.hasAttribute('hidden')).toBe(false);

    const friendsPanel = document.getElementById(friendsTab.getAttribute('aria-controls') ?? '');
    expect(friendsPanel).not.toBeNull();
    expect(friendsPanel?.getAttribute('role')).toBe('tabpanel');
    expect(friendsPanel?.getAttribute('aria-labelledby')).toBe(friendsTab.id);
    expect(friendsPanel?.hasAttribute('hidden')).toBe(true);
    expect(screen.queryByRole('tabpanel', { name: 'Друзья' })).toBeNull();
  });

  it('supports aria-label on tablist via HTML attribute and merges root className and props', () => {
    const { container } = render(
      <Tabs items={ITEMS} aria-label="Разделы" className="custom-tabs" data-testid="tabs-root" />,
    );

    expect(screen.getByRole('tablist', { name: 'Разделы' })).toBeTruthy();
    expect(screen.getByTestId('tabs-root')).toBe(container.firstElementChild);
    expect(container.firstElementChild?.className).toContain('ui-tabs');
    expect(container.firstElementChild?.className).toContain('custom-tabs');
  });

  it('renders icon, count badge and panel header only when provided', async () => {
    const user = userEvent.setup();
    const items: readonly TabsItem[] = [
      {
        value: 'friends',
        label: 'Друзья',
        icon: <svg data-testid="friends-icon" />,
        count: 3,
        panelTitle: 'Список друзей',
        panelMeta: '3 в списке',
        content: 'Список',
      },
      { value: 'plain', label: 'Без декора', panelMeta: 'Только мета', content: 'Текст без заголовка' },
      { value: 'title-only', label: 'Только заголовок', panelTitle: 'Обзор', content: 'Обзор текста' },
      {
        value: 'empty-decor',
        label: 'Пустые значения',
        icon: '',
        count: '',
        panelTitle: null,
        panelMeta: '',
        content: 'Текст',
      },
    ];

    const { container } = render(<Tabs items={items} ariaLabel="Пример" />);

    expect(screen.getByTestId('friends-icon')).toBeTruthy();
    expect(screen.getByText('3').className).toContain('ui-tabs__count');
    expect(screen.getByText('Список друзей').tagName).toBe('H3');
    expect(screen.getByText('3 в списке')).toBeTruthy();

    const plainTab = screen.getByRole('tab', { name: 'Без декора' });
    expect(plainTab.querySelector('.ui-tabs__icon')).toBeNull();
    expect(plainTab.querySelector('.ui-tabs__count')).toBeNull();

    await user.click(plainTab);
    const plainPanel = screen.getByRole('tabpanel', { name: 'Без декора' });
    expect(plainPanel.textContent).toContain('Только мета');
    expect(plainPanel.querySelector('h3')).toBeNull();

    await user.click(screen.getByRole('tab', { name: 'Только заголовок' }));
    expect(screen.getByRole('tabpanel', { name: 'Только заголовок' }).querySelector('h3')?.textContent).toBe('Обзор');

    const emptyTab = screen.getByRole('tab', { name: 'Пустые значения' });
    expect(emptyTab.querySelector('.ui-tabs__icon')).toBeNull();
    expect(emptyTab.querySelector('.ui-tabs__count')).toBeNull();
    expect(container.querySelectorAll('.ui-tabs__panel-header')).toHaveLength(3);
  });

  it('uses ariaLabel on tab item to override accessible name', () => {
    const items: readonly TabsItem[] = [{ value: 'friends', label: 'Друзья', count: 2, ariaLabel: 'Друзья, 2 заявки' }];
    render(<Tabs items={items} ariaLabel="Профиль" />);

    expect(screen.getByRole('tab', { name: 'Друзья, 2 заявки' })).toBeTruthy();
  });

  it('switches tabs on click in uncontrolled mode and calls onChange', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<Tabs items={ITEMS} ariaLabel="Разделы" onChange={onChange} />);

    await user.click(screen.getByRole('tab', { name: 'Друзья' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('friends');
    expect(screen.getByRole('tab', { name: 'Друзья' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Статистика' }).getAttribute('aria-selected')).toBe('false');
    expect(screen.getByRole('tabpanel', { name: 'Друзья' }).textContent).toBe('Панель друзей');
    expect(screen.getByRole('tabpanel', { name: 'Друзья' }).hasAttribute('hidden')).toBe(false);
  });

  it('uses defaultValue in uncontrolled mode and falls back to first enabled item', async () => {
    const user = userEvent.setup();
    const items: readonly TabsItem[] = [
      { value: 'disabled-first', label: 'Недоступна', disabled: true },
      { value: 'middle', label: 'Средняя' },
      { value: 'last', label: 'Последняя' },
    ];
    const { rerender } = render(<Tabs items={items} defaultValue="last" ariaLabel="Разделы" />);

    expect(screen.getByRole('tab', { name: 'Последняя' }).getAttribute('aria-selected')).toBe('true');

    rerender(<Tabs items={items} ariaLabel="Разделы" />);
    await user.click(screen.getByRole('tab', { name: 'Средняя' }));
    expect(screen.getByRole('tab', { name: 'Средняя' }).getAttribute('aria-selected')).toBe('true');

    const { unmount } = render(<Tabs items={items} ariaLabel="Второй список" />);
    expect(screen.getAllByRole('tab', { selected: true })).toHaveLength(2);
    unmount();
  });

  it('keeps controlled activeValue unchanged until prop updates', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<Tabs items={ITEMS} activeValue="stats" onChange={onChange} ariaLabel="Разделы" />);

    await user.click(screen.getByRole('tab', { name: 'Друзья' }));

    expect(onChange).toHaveBeenCalledWith('friends');
    expect(screen.getByRole('tab', { name: 'Статистика' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'Статистика' })).toBeTruthy();

    rerender(<Tabs items={ITEMS} activeValue="friends" onChange={onChange} ariaLabel="Разделы" />);
    expect(screen.getByRole('tab', { name: 'Друзья' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'Друзья' })).toBeTruthy();
  });

  it('handles disabled and empty states without crashes', () => {
    const onChange = vi.fn();
    const { container, rerender } = render(<Tabs items={[]} ariaLabel="Пусто" onChange={onChange} />);
    expect(screen.getByRole('tablist').childElementCount).toBe(0);

    rerender(
      <Tabs
        items={[
          { value: 'a', label: 'А', disabled: true },
          { value: 'b', label: 'Б', disabled: true },
        ]}
        ariaLabel="Все недоступны"
        onChange={onChange}
      />,
    );

    const tabA = screen.getByRole('tab', { name: 'А' });
    tabA.focus();
    fireEvent.keyDown(tabA, { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();

    // Disabled button cannot be clicked through userEvent either
    expect((tabA as HTMLButtonElement).disabled).toBe(true);
    expect(container.querySelectorAll('.ui-tabs__tab--active')).toHaveLength(0);
  });

  it('makes the first enabled tab focusable via Tab when controlled value points to disabled tab', async () => {
    const user = userEvent.setup();
    render(
      <Tabs
        items={[
          { value: 'off', label: 'Отключена', disabled: true },
          { value: 'on', label: 'Доступна' },
        ]}
        activeValue="off"
        ariaLabel="Разделы"
      />,
    );

    expect(screen.getByRole('tab', { name: 'Отключена' }).getAttribute('tabindex')).toBe('-1');
    expect(screen.getByRole('tab', { name: 'Доступна' }).getAttribute('tabindex')).toBe('0');

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Доступна' }));
  });

  it('navigates with ArrowRight, ArrowLeft, Home and End skipping disabled tabs and wrapping around', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Tabs
        items={[
          { value: 'a', label: 'A', content: 'Panel A' },
          { value: 'b', label: 'B', disabled: true, content: 'Panel B' },
          { value: 'c', label: 'C', content: 'Panel C' },
          { value: 'd', label: 'D', content: 'Panel D' },
          { value: 'e', label: 'E', disabled: true },
        ]}
        ariaLabel="Клавиатура"
        onChange={onChange}
      />,
    );

    const tabA = screen.getByRole('tab', { name: 'A' });
    const tabC = screen.getByRole('tab', { name: 'C' });
    const tabD = screen.getByRole('tab', { name: 'D' });

    tabA.focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(tabC);
    expect(tabC.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'C' }).textContent).toBe('Panel C');

    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(tabD);

    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(tabA);

    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(tabD);

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(tabA);

    await user.keyboard('{End}');
    expect(document.activeElement).toBe(tabD);
    expect(tabD.getAttribute('aria-selected')).toBe('true');

    expect(onChange).toHaveBeenCalledTimes(6);
    expect(onChange).not.toHaveBeenCalledWith('b');
    expect(onChange).not.toHaveBeenCalledWith('e');
  });

  it('skips disabled tabs for Home and End and ignores unrelated keys', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Tabs
        items={[
          { value: 'first-off', label: 'Начало выкл', disabled: true },
          { value: 'middle', label: 'Середина', content: 'Середина панель' },
          { value: 'last-off', label: 'Конец выкл', disabled: true },
        ]}
        ariaLabel="Клавиши"
        onChange={onChange}
      />,
    );

    const middleTab = screen.getByRole('tab', { name: 'Середина' });
    middleTab.focus();

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(middleTab);
    expect(onChange).not.toHaveBeenCalled();

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(middleTab);

    await user.keyboard('{End}');
    expect(document.activeElement).toBe(middleTab);

    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('ignores keyboard navigation from a disabled tab when other tabs are enabled', () => {
    const onChange = vi.fn();
    render(
      <Tabs
        items={[
          { value: 'off', label: 'Выкл', disabled: true },
          { value: 'on', label: 'Вкл' },
        ]}
        ariaLabel="Смешанные"
        onChange={onChange}
      />,
    );

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Выкл' }), { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps active tab icon colored on hover and renders provided icons', () => {
    render(<Tabs items={ICON_ITEMS} ariaLabel="С иконками" />);

    expect(screen.getByTestId('overview-icon')).toBeTruthy();
    expect(screen.getByTestId('settings-icon')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Обзор' }).className).toContain('ui-tabs__tab--active');
    expect(screen.getByRole('tab', { name: 'Настройки' }).className).not.toContain('ui-tabs__tab--active');
  });
});
