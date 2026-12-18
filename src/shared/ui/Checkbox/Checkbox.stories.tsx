import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Checkbox } from '@/shared/ui';
import { expect, fn, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Shared/Checkbox',
  component: Checkbox,
  args: {
    label: 'Запомнить меня',
    onChange: fn(),
  },
} satisfies Meta<typeof Checkbox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const checkbox = canvas.getByLabelText('Запомнить меня');

    await userEvent.tab();
    await expect(checkbox).toHaveFocus();

    await userEvent.keyboard(' ');
    await expect((checkbox as HTMLInputElement).checked).toBe(true);
    await expect(args.onChange).toHaveBeenCalled();
  },
};

export const Checked: Story = {
  args: {
    defaultChecked: true,
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('Запомнить меня')).toBeDisabled();
  },
};

export const LongText: Story = {
  args: {
    label:
      'Я принимаю условия использования и подтверждаю, что прочитал длинный текст, который должен переноситься корректно',
  },
  render: (args) => (
    <div style={{ width: 320 }}>
      <Checkbox {...args} />
    </div>
  ),
};
