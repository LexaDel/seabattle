import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Alert, Button, Typography } from '@/shared/ui';

import { getExtendedStatsErrorMessage } from '../../model';

import './ExtendedStatsError.scss';

export interface ExtendedStatsErrorProps {
  error: Error;
  onRetry: () => void;
}

export const ExtendedStatsError: FC<ExtendedStatsErrorProps> = ({ error, onRetry }) => {
  const t = useTranslation();

  return (
    <Alert variant="error" className="extended-stats-error">
      <Typography as="span" color="inherit" className="extended-stats-error__text">
        {t(getExtendedStatsErrorMessage(error))}
      </Typography>
      <Button size="small" onClick={onRetry}>
        {t('profile.extended.retry')}
      </Button>
    </Alert>
  );
};
