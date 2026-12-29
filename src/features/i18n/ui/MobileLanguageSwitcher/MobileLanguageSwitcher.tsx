import type { LocalePreference } from '@/shared/i18n';

import { LOCALE_LABELS, useI18n, useTranslation } from '@/shared/i18n';
import { BottomSheet, Icon, LanguagePicker } from '@/shared/ui';
import { useState, type FC } from 'react';

import './MobileLanguageSwitcher.scss';

export const MobileLanguageSwitcher: FC = () => {
  const t = useTranslation();
  const { locale, preference, setPreference } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const options = [
    { code: 'system', label: t('language.system') },
    { code: 'ru', label: LOCALE_LABELS.ru },
    { code: 'en', label: LOCALE_LABELS.en },
  ];
  const valueLabel = preference === 'system' ? t('language.system') : LOCALE_LABELS[locale];
  const handleOpen = () => {
    setIsOpen(true);
  };
  const handleClose = () => {
    setIsOpen(false);
  };
  const handleSelectLanguage = (code: string) => {
    setPreference(code as LocalePreference);
    setIsOpen(false);
  };

  return (
    <>
      <button type="button" className="mobile-language-switcher" onClick={handleOpen}>
        <span className="mobile-language-switcher__label">{t('menu.section.language')}</span>
        <span className="mobile-language-switcher__value">
          <span>{valueLabel}</span>
          <Icon name="chevron-right" size="sm" />
        </span>
      </button>

      <BottomSheet
        isOpen={isOpen}
        onClose={handleClose}
        title={t('language.label')}
        closeButtonAriaLabel={t('common.close')}
      >
        <LanguagePicker locales={options} activeLocale={preference} onSelect={handleSelectLanguage} variant="sheet" />
      </BottomSheet>
    </>
  );
};
