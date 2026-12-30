import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Alert, Button, Typography } from '@/shared/ui';

import { getRatingErrorMessage } from '../../model';

import './RatingError.scss';

export interface RatingErrorProps {
  error: Error;
  onRetry: () => void;
}

export const RatingError: FC<RatingErrorProps> = ({ error, onRetry }) => {
  const t = useTranslation();

  return (
    <Alert variant="error" className="rating-error">
      <Typography as="span" color="inherit" className="rating-error__text">
        {t(getRatingErrorMessage(error))}
      </Typography>
      <Button size="small" onClick={onRetry}>
        {t('rating.retry')}
      </Button>
    </Alert>
  );
};
