import type { FC } from 'react';

import { HistoryContent } from '@/features/history';
import { useTranslation } from '@/shared/i18n';
import { PageHeader, Panel } from '@/shared/ui';

import './HistoryScreen.scss';

export const HistoryScreen: FC = () => {
  const t = useTranslation();

  return (
    <section className="history-screen">
      <PageHeader title={t('history.title')} subtitle={t('history.subtitle')} />

      <Panel className="history-screen__panel">
        <HistoryContent />
      </Panel>
    </section>
  );
};
