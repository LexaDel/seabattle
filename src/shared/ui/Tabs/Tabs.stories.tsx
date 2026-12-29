import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Icon, Tab, Tabs } from '@/shared/ui';
import { expect, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Shared/Tabs',
  component: Tabs,
  subcomponents: { Tab },
} satisfies Meta<typeof Tabs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Tabs ariaLabel="Пример секции">
      <Tab value="overview" label="Обзор" icon={<Icon name="history" />} panelTitle="Обзор" panelMeta="раздел 1">
        Контент панели «Обзор». Он живёт внутри той же секции, что и шапка вкладок.
      </Tab>
      <Tab value="settings" label="Настройки" icon={<Icon name="layers" />} panelTitle="Настройки" panelMeta="раздел 2">
        Контент панели «Настройки».
      </Tab>
    </Tabs>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const overviewTab = canvas.getByRole('tab', { name: 'Обзор' });
    const settingsTab = canvas.getByRole('tab', { name: 'Настройки' });

    await expect(overviewTab).toHaveAttribute('aria-selected', 'true');
    await expect(canvas.getByRole('tabpanel', { name: 'Обзор' })).toBeVisible();

    await userEvent.click(settingsTab);
    await expect(settingsTab).toHaveAttribute('aria-selected', 'true');
    await expect(overviewTab).toHaveAttribute('aria-selected', 'false');
    await expect(canvas.getByRole('tabpanel', { name: 'Настройки' })).toBeVisible();

    settingsTab.focus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(overviewTab).toHaveFocus();
    await expect(overviewTab).toHaveAttribute('aria-selected', 'true');
  },
};

export const ProfileSection: Story = {
  render: () => (
    <div style={{ maxWidth: 860 }}>
      <Tabs ariaLabel="Разделы профиля" defaultValue="stats">
        <Tab value="stats" label="Статистика" icon={<Icon name="bar-chart" />} panelTitle="Сводка" panelMeta="0 матчей">
          Сыгранных матчей пока нет.
        </Tab>
        <Tab
          value="friends"
          label="Друзья"
          icon={<Icon name="users" />}
          count={3}
          panelTitle="Список друзей"
          panelMeta="3 в списке"
        >
          Здесь отображается список друзей игрока.
        </Tab>
      </Tabs>
    </div>
  ),
};

export const States: Story = {
  render: () => (
    <Tabs ariaLabel="Пример состояний">
      <Tab value="active" label="Активна">
        Активная вкладка выделена цветом текста и акцентной линией снизу; наведение подсвечивает только саму вкладку.
      </Tab>
      <Tab value="default" label="Обычная">
        Обычная вкладка без выделения.
      </Tab>
      <Tab value="disabled" label="Недоступна" disabled>
        Недоступная вкладка не выбирается.
      </Tab>
    </Tabs>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const activeTab = canvas.getByRole('tab', { name: 'Активна' });
    const disabledTab = canvas.getByRole('tab', { name: 'Недоступна' });

    await expect(activeTab).toHaveAttribute('aria-selected', 'true');
    await expect(disabledTab).toBeDisabled();

    activeTab.focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('tab', { name: 'Обычная' })).toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard('{ArrowRight}');
    await expect(activeTab).toHaveAttribute('aria-selected', 'true');
  },
};

export const ScrollableHeader: Story = {
  render: () => (
    <div style={{ maxWidth: 360 }}>
      <Tabs ariaLabel="Длинная шапка">
        <Tab value="overview" label="Обзор" icon={<Icon name="history" />}>
          Обзор
        </Tab>
        <Tab value="settings" label="Настройки" icon={<Icon name="layers" />}>
          Настройки
        </Tab>
        <Tab value="history" label="История матчей">
          История
        </Tab>
        <Tab value="friends" label="Друзья и приглашения" count={12}>
          Друзья
        </Tab>
        <Tab value="stats" label="Расширенная статистика">
          Статистика
        </Tab>
      </Tabs>
    </div>
  ),
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  render: () => (
    <Tabs ariaLabel="Разделы профиля">
      <Tab value="stats" label="Статистика" icon={<Icon name="bar-chart" />} panelTitle="Сводка" panelMeta="0 матчей">
        Сыгранных матчей пока нет.
      </Tab>
      <Tab value="friends" label="Друзья" icon={<Icon name="users" />} count={3}>
        Список друзей
      </Tab>
    </Tabs>
  ),
};
