import { useIntl } from 'react-intl';

type IntlFormatMessage = ReturnType<typeof useIntl>['formatMessage'];
type MessageValues = Parameters<IntlFormatMessage>[1];

export function useTranslation(): (id: string, values?: MessageValues) => string {
  const intl = useIntl();

  return (id, values) => {
    const result = intl.formatMessage({ id }, values);
    return typeof result === 'string' ? result : String(result);
  };
}
