import type { LocalePreference } from '@/shared/i18n';
import type { FC } from 'react';

import { LOCALE_LABELS, LOCALES, useI18n } from '@/shared/i18n';
import { Icon, LanguagePicker, Popover } from '@/shared/ui';

import './DesktopLanguageSwitcher.scss';

const LANGUAGE_OPTIONS = LOCALES.map((code) => ({
  code,
  label: LOCALE_LABELS[code],
}));

export const DesktopLanguageSwitcher: FC = () => {
  const { locale, setPreference } = useI18n();

  return (
    <Popover
      trigger={
        <>
          <Icon name="globe" size="sm" />
          <span className="desktop-language-switcher__code">{locale.toUpperCase()}</span>
          <Icon name="chevron-down" size="sm" className="desktop-language-switcher__chevron" />
        </>
      }
      triggerClassName="desktop-language-switcher__trigger"
      triggerAriaLabel={locale.toUpperCase()}
      align="end"
    >
      <LanguagePicker
        locales={LANGUAGE_OPTIONS}
        activeLocale={locale}
        onSelect={(code) => {
          setPreference(code as LocalePreference);
        }}
        variant="popover"
      />
    </Popover>
  );
};
