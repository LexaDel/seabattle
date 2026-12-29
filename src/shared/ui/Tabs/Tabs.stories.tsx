import type { TabsItem } from '@/shared/ui';
import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Icon, Tabs } from '@/shared/ui';
import { expect, userEvent, within } from 'storybook/test';

const SECTION_ITEMS: readonly TabsItem[] = [
  {
    value: 'overview',
    label: 'Обзор',
    icon: <Icon name="history" />,
    panelTitle: 'Обзор',
    panelMeta: 'раздел 1',
    content: 'Контент панели «Обзор». Он живёт внутри той же секции, что и шапка вкладок.',
  },
  {
    value: 'settings',
    label: 'Настройки',
    icon: <Icon name="layers" />,
    panelTitle: 'Настройки',
    panelMeta: 'раздел 2',
    content: 'Контент панели «Настройки».',
  },
];

const FRIENDS_ICON = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    width="18"
    height="18"
  >
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const PROFILE_ITEMS: readonly TabsItem[] = [
  {
    value: 'stats',
    label: 'Статистика',
    icon: <Icon name="bar-chart" />,
    panelTitle: 'Сводка',
    panelMeta: '0 матчей',
    content: 'Сыгранных матчей пока нет.',
  },
  {
    value: 'friends',
    label: 'Друзья',
    icon: FRIENDS_ICON,
    count: 3,
    panelTitle: 'Список друзей',
    panelMeta: '3 в списке',
    content: 'Здесь отображается список друзей игрока.',
  },
];

const STATES_ITEMS: readonly TabsItem[] = [
  { value: 'active', label: 'Активна', content: 'Активная вкладка выделена цветом текста и акцентной линией снизу.' },
  { value: 'default', label: 'Обычная', content: 'Обычная вкладка без выделения.' },
  { value: 'disabled', label: 'Недоступна', disabled: true, content: 'Недоступная вкладка не выбирается.' },
];

const meta = {
  title: 'Shared/Tabs',
  component: Tabs,
  args: {
    ariaLabel: 'Пример секции',
    items: SECTION_ITEMS,
  },
} satisfies Meta<typeof Tabs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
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
  args: {
    ariaLabel: 'Разделы профиля',
    items: PROFILE_ITEMS,
    defaultValue: 'stats',
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 860 }}>
        <Story />
      </div>
    ),
  ],
};

export const States: Story = {
  args: {
    ariaLabel: 'Пример состояний',
    items: STATES_ITEMS,
  },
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
  args: {
    items: [
      ...SECTION_ITEMS,
      { value: 'history', label: 'История матчей', content: 'История' },
      { value: 'friends', label: 'Друзья и приглашения', count: 12, content: 'Друзья' },
      { value: 'stats', label: 'Расширенная статистика', content: 'Статистика' },
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  args: {
    ariaLabel: 'Разделы профиля',
    items: PROFILE_ITEMS,
  },
};
