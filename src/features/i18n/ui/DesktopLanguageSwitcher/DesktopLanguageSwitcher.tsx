import type { LocalePreference } from '@/shared/i18n';
import type { FC } from 'react';

import { LOCALE_LABELS, useI18n, useTranslation } from '@/shared/i18n';
import { Icon, LanguagePicker, Popover } from '@/shared/ui';

import './DesktopLanguageSwitcher.scss';

export const DesktopLanguageSwitcher: FC = () => {
  const t = useTranslation();
  const { locale, preference, setPreference } = useI18n();
  const handleSelectLanguage = (code: string) => {
    setPreference(code as LocalePreference);
  };
  const options = [
    { code: 'system', label: t('language.system') },
    { code: 'ru', label: LOCALE_LABELS.ru },
    { code: 'en', label: LOCALE_LABELS.en },
  ];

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
      <LanguagePicker locales={options} activeLocale={preference} onSelect={handleSelectLanguage} variant="popover" />
    </Popover>
  );
};
