import type { Decorator } from '@storybook/react';

import { I18nProvider, type Locale } from '@/shared/i18n';

function getLocale(value: unknown): Locale {
  return value === 'en' ? 'en' : 'ru';
}

export const withI18n: Decorator = (Story, context) => {
  const locale = getLocale(context.globals.locale);

  return (
    <I18nProvider key={locale} initialPreference={locale}>
      <Story />
    </I18nProvider>
  );
};
