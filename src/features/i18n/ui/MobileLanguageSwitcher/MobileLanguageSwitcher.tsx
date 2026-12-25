import type { LocalePreference } from '@/shared/i18n';

import { LOCALE_LABELS, LOCALES, useI18n, useTranslation } from '@/shared/i18n';
import { BottomSheet, Icon, LanguagePicker } from '@/shared/ui';
import { useState, type FC } from 'react';

import './MobileLanguageSwitcher.scss';

const LANGUAGE_OPTIONS = LOCALES.map((code) => ({
  code,
  label: LOCALE_LABELS[code],
}));

export const MobileLanguageSwitcher: FC = () => {
  const t = useTranslation();
  const { locale, setPreference } = useI18n();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" className="mobile-language-switcher" onClick={() => setIsOpen(true)}>
        <span className="mobile-language-switcher__label">{t('menu.section.language')}</span>
        <span className="mobile-language-switcher__value">
          <span>{LOCALE_LABELS[locale]}</span>
          <Icon name="chevron-right" size="sm" />
        </span>
      </button>

      <BottomSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={t('language.label')}
        closeButtonAriaLabel={t('common.close')}
      >
        <LanguagePicker
          locales={LANGUAGE_OPTIONS}
          activeLocale={locale}
          onSelect={(code) => {
            setPreference(code as LocalePreference);
            setIsOpen(false);
          }}
          variant="sheet"
        />
      </BottomSheet>
    </>
  );
};
