import type { FC } from 'react';

import './AppLoading.scss';

interface AppLoadingProps {
  message: string;
}

export const AppLoading: FC<AppLoadingProps> = ({ message }) => (
  <div className="app-loading" role="status" aria-live="polite">
    <div className="app-loading__spinner" aria-hidden="true" />
    <p className="app-loading__message">{message}</p>
  </div>
);
