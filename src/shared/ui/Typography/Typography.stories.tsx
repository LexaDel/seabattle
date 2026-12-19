import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Typography } from '@/shared/ui';
import { expect, within } from 'storybook/test';

const meta = {
  title: 'Shared/Typography',
  component: Typography,
  args: {
    children: 'Текст интерфейса',
  },
} satisfies Meta<typeof Typography>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AsHeading: Story = {
  args: {
    as: 'h1',
    variant: 'h1',
    children: 'Заголовок страницы',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const heading = canvas.getByRole('heading', { level: 1, name: 'Заголовок страницы' });

    await expect(heading.tagName).toBe('H1');
  },
};

export const AllRoles: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      <Typography as="h1" variant="h1">
        H1 — Заголовок страницы
      </Typography>
      <Typography as="h2" variant="h2">
        H2 — Заголовок раздела
      </Typography>
      <Typography as="h3" variant="h3">
        H3 — Подраздел
      </Typography>
      <Typography>Body — основной текст</Typography>
      <Typography variant="small">Small — подпись</Typography>
      <Typography variant="caption">Caption — пояснение</Typography>
      <Typography variant="mono">Mono — ABC23456</Typography>
      <Typography variant="code">Code — ABC23456</Typography>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = canvas.getByText('Body — основной текст');

    await expect(body.tagName).toBe('P');
  },
};

export const ColorsAndWeights: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 8 }}>
      <Typography color="primary">Primary</Typography>
      <Typography color="secondary">Secondary</Typography>
      <Typography color="muted">Muted</Typography>
      <Typography color="inherit">Inherit</Typography>
      <Typography weight="medium">Medium</Typography>
      <Typography weight="semibold">Semibold</Typography>
      <Typography weight="bold">Bold</Typography>
    </div>
  ),
};
