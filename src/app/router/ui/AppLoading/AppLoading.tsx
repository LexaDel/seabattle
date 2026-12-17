import type { FC } from 'react';

interface AppLoadingProps {
  message: string;
}

export const AppLoading: FC<AppLoadingProps> = ({ message }) => (
  <div className="app-loading" role="status">
    {message}
  </div>
);
