import type { ReactNode } from 'react';

import { useIntl } from 'react-intl';

type RichValues = Record<string, ReactNode | ((chunks: ReactNode[]) => ReactNode)>;

export function useRichTranslation(): (id: string, values?: RichValues) => ReactNode {
  const intl = useIntl();

  return (id, values) => intl.formatMessage({ id }, values as never) as unknown as ReactNode;
}
