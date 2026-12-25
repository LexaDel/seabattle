import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { LanguagePicker } from '@/shared/ui';
import { useState } from 'react';

const LOCALES = [
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Español' },
];

const meta = {
  title: 'Shared/LanguagePicker',
  component: LanguagePicker,
  args: {
    locales: LOCALES,
    activeLocale: 'ru',
    variant: 'popover',
    onSelect: () => {},
  },
} satisfies Meta<typeof LanguagePicker>;

export default meta;

type Story = StoryObj<typeof meta>;

const PopoverExample = () => {
  const [activeLocale, setActiveLocale] = useState('ru');

  return (
    <div role="menu" aria-label="Language">
      <LanguagePicker locales={LOCALES} activeLocale={activeLocale} onSelect={setActiveLocale} variant="popover" />
    </div>
  );
};

const SheetExample = () => {
  const [activeLocale, setActiveLocale] = useState('ru');

  return <LanguagePicker locales={LOCALES} activeLocale={activeLocale} onSelect={setActiveLocale} variant="sheet" />;
};

export const Popover: Story = {
  render: () => <PopoverExample />,
};

export const Sheet: Story = {
  render: () => <SheetExample />,
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  render: () => <PopoverExample />,
};
