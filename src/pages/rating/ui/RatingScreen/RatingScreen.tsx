import type { FC } from 'react';

import { RatingContent } from '@/features/rating';
import { useTranslation } from '@/shared/i18n';
import { PageHeader } from '@/shared/ui';

import './RatingScreen.scss';

interface RatingScreenProps {
  onPlayOnline: () => void;
}

export const RatingScreen: FC<RatingScreenProps> = ({ onPlayOnline }) => {
  const t = useTranslation();

  return (
    <section className="rating-screen">
      <PageHeader title={t('rating.title')} subtitle={t('rating.subtitle')} />
      <RatingContent onPlayOnline={onPlayOnline} />
    </section>
  );
};
