import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { FormField, Input } from '@/shared/ui';

const meta = {
  title: 'Shared/FormField',
  component: FormField,
  args: {
    label: 'Email',
    htmlFor: 'email',
  },
} satisfies Meta<typeof FormField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: null,
  },
  render: (args) => (
    <FormField {...args}>
      <Input id="email" placeholder="captain@fleet.sea" />
    </FormField>
  ),
};

export const WithHint: Story = {
  args: {
    children: null,
  },
  render: (args) => (
    <FormField {...args} hint="Используйте рабочий email" hintId="email-hint">
      <Input id="email" placeholder="captain@fleet.sea" aria-describedby="email-hint" />
    </FormField>
  ),
};

export const WithError: Story = {
  args: {
    children: null,
  },
  render: (args) => (
    <FormField {...args} error="Поле обязательно" errorId="email-error">
      <Input id="email" placeholder="captain@fleet.sea" aria-describedby="email-error" />
    </FormField>
  ),
};
