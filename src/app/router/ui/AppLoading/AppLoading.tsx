import type { FC } from 'react';

import { Typography } from '@/shared/ui';

import './AppLoading.scss';

interface AppLoadingProps {
  message: string;
}

export const AppLoading: FC<AppLoadingProps> = ({ message }) => (
  <div className="app-loading" role="status" aria-live="polite">
    <div className="app-loading__spinner" aria-hidden="true" />
    <Typography variant="body" color="secondary" className="app-loading__message">
      {message}
    </Typography>
  </div>
);
