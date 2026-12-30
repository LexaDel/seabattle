import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Alert, Button, Typography } from '@/shared/ui';

import { getHistoryErrorMessage } from '../../model';

import './HistoryError.scss';

export interface HistoryErrorProps {
  error: Error;
  onRetry: () => void;
}

export const HistoryError: FC<HistoryErrorProps> = ({ error, onRetry }) => {
  const t = useTranslation();

  return (
    <Alert variant="error" className="history__error">
      <Typography as="span" color="inherit">
        {t(getHistoryErrorMessage(error))}
      </Typography>
      <Button size="small" onClick={onRetry}>
        {t('history.retry')}
      </Button>
    </Alert>
  );
};
