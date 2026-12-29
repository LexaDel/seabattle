import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Tab, Tabs } from './index';

const renderBasicTabs = (props: Partial<Parameters<typeof Tabs>[0]> = {}) =>
  render(
    <Tabs ariaLabel="Разделы" {...props}>
      <Tab value="stats" label="Статистика">
        Панель статистики
      </Tab>
      <Tab value="friends" label="Друзья" count={3}>
        Панель друзей
      </Tab>
    </Tabs>,
  );

describe('Tabs', () => {
  it('Tab renders nothing on its own and is consumed declaratively by Tabs', () => {
    const { container } = render(
      <Tab value="single" label="Одна вкладка">
        Контент
      </Tab>,
    );

    expect(container.innerHTML).toBe('');
  });

  it('renders tablist, tabs and panels with linked ARIA attributes', () => {
    renderBasicTabs({ ariaLabel: 'Разделы профиля' });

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
      <Tabs aria-label="Разделы" className="custom-tabs" data-testid="tabs-root">
        <Tab value="stats" label="Статистика">
          Панель
        </Tab>
      </Tabs>,
    );

    expect(screen.getByRole('tablist', { name: 'Разделы' })).toBeTruthy();
    expect(screen.getByTestId('tabs-root')).toBe(container.firstElementChild);
    expect(container.firstElementChild?.className).toContain('ui-tabs');
    expect(container.firstElementChild?.className).toContain('custom-tabs');
  });

  it('ignores non-element conditional children', () => {
    const showExtra = false;

    render(
      <Tabs ariaLabel="Условные вкладки">
        <Tab value="first" label="Первая">
          Первая панель
        </Tab>
        {showExtra && (
          <Tab value="extra" label="Дополнительная">
            Лишняя панель
          </Tab>
        )}
        {null}
      </Tabs>,
    );

    expect(screen.getAllByRole('tab')).toHaveLength(1);
    expect(screen.queryByRole('tab', { name: 'Дополнительная' })).toBeNull();
  });

  it('renders icon, count badge and panel header only when provided', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Tabs ariaLabel="Пример">
        <Tab
          value="friends"
          label="Друзья"
          icon={<svg data-testid="friends-icon" />}
          count={3}
          panelTitle="Список друзей"
          panelMeta="3 в списке"
        >
          Список
        </Tab>
        <Tab value="plain" label="Без декора" panelMeta="Только мета">
          Текст без заголовка
        </Tab>
        <Tab value="title-only" label="Только заголовок" panelTitle="Обзор">
          Обзор текста
        </Tab>
        <Tab value="empty-decor" label="Пустые значения" icon="" count="" panelTitle={null} panelMeta="">
          Текст
        </Tab>
      </Tabs>,
    );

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

  it('uses ariaLabel on Tab to override accessible name', () => {
    render(
      <Tabs ariaLabel="Профиль">
        <Tab value="friends" label="Друзья" count={2} ariaLabel="Друзья, 2 заявки">
          Панель
        </Tab>
      </Tabs>,
    );

    expect(screen.getByRole('tab', { name: 'Друзья, 2 заявки' })).toBeTruthy();
  });

  it('switches tabs on click in uncontrolled mode and calls onChange', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    renderBasicTabs({ onChange });

    await user.click(screen.getByRole('tab', { name: 'Друзья' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('friends');
    expect(screen.getByRole('tab', { name: 'Друзья' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Статистика' }).getAttribute('aria-selected')).toBe('false');
    expect(screen.getByRole('tabpanel', { name: 'Друзья' }).textContent).toBe('Панель друзей');
    expect(screen.getByRole('tabpanel', { name: 'Друзья' }).hasAttribute('hidden')).toBe(false);
  });

  it('uses defaultValue in uncontrolled mode and falls back to first enabled tab', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <Tabs defaultValue="last" ariaLabel="Разделы">
        <Tab value="disabled-first" label="Недоступна" disabled>
          Панель 1
        </Tab>
        <Tab value="middle" label="Средняя">
          Панель 2
        </Tab>
        <Tab value="last" label="Последняя">
          Панель 3
        </Tab>
      </Tabs>,
    );

    expect(screen.getByRole('tab', { name: 'Последняя' }).getAttribute('aria-selected')).toBe('true');

    rerender(
      <Tabs ariaLabel="Разделы">
        <Tab value="disabled-first" label="Недоступна" disabled>
          Панель 1
        </Tab>
        <Tab value="middle" label="Средняя">
          Панель 2
        </Tab>
        <Tab value="last" label="Последняя">
          Панель 3
        </Tab>
      </Tabs>,
    );
    await user.click(screen.getByRole('tab', { name: 'Средняя' }));
    expect(screen.getByRole('tab', { name: 'Средняя' }).getAttribute('aria-selected')).toBe('true');

    const { unmount } = render(
      <Tabs ariaLabel="Второй список">
        <Tab value="disabled-first" label="Недоступна" disabled>
          Панель 1
        </Tab>
        <Tab value="enabled" label="Доступная">
          Панель
        </Tab>
      </Tabs>,
    );
    expect(screen.getByRole('tab', { name: 'Доступная' }).getAttribute('aria-selected')).toBe('true');
    unmount();
  });

  it('keeps controlled activeValue unchanged until prop updates', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const renderControlled = (activeValue: string) => (
      <Tabs activeValue={activeValue} onChange={onChange} ariaLabel="Разделы">
        <Tab value="stats" label="Статистика">
          Панель статистики
        </Tab>
        <Tab value="friends" label="Друзья">
          Панель друзей
        </Tab>
      </Tabs>
    );

    const { rerender } = render(renderControlled('stats'));
    await user.click(screen.getByRole('tab', { name: 'Друзья' }));

    expect(onChange).toHaveBeenCalledWith('friends');
    expect(screen.getByRole('tab', { name: 'Статистика' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'Статистика' })).toBeTruthy();

    rerender(renderControlled('friends'));
    expect(screen.getByRole('tab', { name: 'Друзья' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'Друзья' })).toBeTruthy();
  });

  it('handles empty and all-disabled states without crashes', () => {
    const onChange = vi.fn();
    const { container, rerender } = render(<Tabs ariaLabel="Пусто" onChange={onChange} />);
    expect(screen.getByRole('tablist').childElementCount).toBe(0);

    rerender(
      <Tabs ariaLabel="Все недоступны" onChange={onChange}>
        <Tab value="a" label="А" disabled>
          Панель А
        </Tab>
        <Tab value="b" label="Б" disabled>
          Панель Б
        </Tab>
      </Tabs>,
    );

    const tabA = screen.getByRole('tab', { name: 'А' });
    tabA.focus();
    fireEvent.keyDown(tabA, { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();

    expect((tabA as HTMLButtonElement).disabled).toBe(true);
    expect(container.querySelectorAll('.ui-tabs__tab--active')).toHaveLength(0);
  });

  it('makes the first enabled tab focusable via Tab when controlled value points to disabled tab', async () => {
    const user = userEvent.setup();
    render(
      <Tabs activeValue="off" ariaLabel="Разделы">
        <Tab value="off" label="Отключена" disabled>
          Панель 1
        </Tab>
        <Tab value="on" label="Доступна">
          Панель 2
        </Tab>
      </Tabs>,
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
      <Tabs ariaLabel="Клавиатура" onChange={onChange}>
        <Tab value="a" label="A">
          Panel A
        </Tab>
        <Tab value="b" label="B" disabled>
          Panel B
        </Tab>
        <Tab value="c" label="C">
          Panel C
        </Tab>
        <Tab value="d" label="D">
          Panel D
        </Tab>
        <Tab value="e" label="E" disabled>
          Panel E
        </Tab>
      </Tabs>,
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
      <Tabs ariaLabel="Клавиши" onChange={onChange}>
        <Tab value="first-off" label="Начало выкл" disabled>
          Панель 1
        </Tab>
        <Tab value="middle" label="Середина">
          Середина панель
        </Tab>
        <Tab value="last-off" label="Конец выкл" disabled>
          Панель 3
        </Tab>
      </Tabs>,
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
      <Tabs ariaLabel="Смешанные" onChange={onChange}>
        <Tab value="off" label="Выкл" disabled>
          Панель 1
        </Tab>
        <Tab value="on" label="Вкл">
          Панель 2
        </Tab>
      </Tabs>,
    );

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Выкл' }), { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('renders tab icons and marks only the active tab', () => {
    render(
      <Tabs ariaLabel="С иконками">
        <Tab value="overview" label="Обзор" icon={<svg data-testid="overview-icon" />}>
          Обзор контента
        </Tab>
        <Tab value="settings" label="Настройки" icon={<svg data-testid="settings-icon" />}>
          Настройки контента
        </Tab>
      </Tabs>,
    );

    expect(screen.getByTestId('overview-icon')).toBeTruthy();
    expect(screen.getByTestId('settings-icon')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Обзор' }).className).toContain('ui-tabs__tab--active');
    expect(screen.getByRole('tab', { name: 'Настройки' }).className).not.toContain('ui-tabs__tab--active');
  });
});
