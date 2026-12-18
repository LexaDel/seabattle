import type { ComponentProps } from 'react';

import type { Button } from '../../shared/ui/Button';
import type { InputProps } from '../../shared/ui/Input';

export interface ShowcaseButtonFixture {
  label: string;
  variant?: ComponentProps<typeof Button>['variant'];
  size?: ComponentProps<typeof Button>['size'];
  disabled?: boolean;
}

export interface ShowcaseButtonGroup {
  id: string;
  items: readonly ShowcaseButtonFixture[];
}

export type ShowcaseInputFixture = Pick<InputProps, 'id' | 'label' | 'placeholder' | 'hint' | 'error' | 'disabled'>;

export const SHOWCASE_BUTTON_GROUPS: readonly ShowcaseButtonGroup[] = [
  {
    id: 'variants',
    items: [
      { label: 'Primary', variant: 'primary' },
      { label: 'Secondary', variant: 'secondary' },
      { label: 'Link', variant: 'link' },
    ],
  },
  {
    id: 'sizes',
    items: [
      { label: 'Small', size: 'small' },
      { label: 'Medium', size: 'medium' },
      { label: 'Large', size: 'large' },
    ],
  },
  {
    id: 'disabled',
    items: [
      { label: 'Disabled', disabled: true },
      { label: 'Disabled primary', variant: 'primary', disabled: true },
    ],
  },
];

export const SHOWCASE_INPUT_FIXTURES: readonly ShowcaseInputFixture[] = [
  { id: 'showcase-input-plain', placeholder: 'Plain' },
  { id: 'showcase-input-label', label: 'With label', placeholder: 'Value' },
  { id: 'showcase-input-hint', label: 'With hint', hint: 'This is a hint' },
  { id: 'showcase-input-error', label: 'With error', error: 'This is an error' },
  { id: 'showcase-input-disabled', label: 'Disabled', disabled: true },
];
