import type { FC, MouseEvent } from 'react';

import clsx from 'clsx';

import { Icon } from '../Icon';

import './LanguagePicker.scss';

export interface LanguagePickerOption {
  code: string;
  label: string;
}

export type LanguagePickerVariant = 'popover' | 'sheet';

export interface LanguagePickerProps {
  locales: readonly LanguagePickerOption[];
  activeLocale: string;
  onSelect: (locale: string) => void;
  variant: LanguagePickerVariant;
  className?: string;
}

export const LanguagePicker: FC<LanguagePickerProps> = ({ locales, activeLocale, onSelect, variant, className }) => {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onSelect(event.currentTarget.dataset.code as string);
  };

  return (
    <div
      className={clsx('ui-language-picker', `ui-language-picker--${variant}`, className)}
      role={variant === 'sheet' ? 'radiogroup' : undefined}
    >
      {locales.map((locale) => {
        const isActive = locale.code === activeLocale;

        return (
          <button
            key={locale.code}
            type="button"
            role={variant === 'popover' ? 'menuitemradio' : 'radio'}
            aria-checked={isActive}
            className={clsx('ui-language-picker__item', isActive && 'ui-language-picker__item--active')}
            data-code={locale.code}
            onClick={handleClick}
          >
            <span className="ui-language-picker__label">{locale.label}</span>
            <Icon
              name="check"
              size="sm"
              className={clsx('ui-language-picker__check', isActive && 'ui-language-picker__check--visible')}
            />
          </button>
        );
      })}
    </div>
  );
};
