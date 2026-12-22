import type { FC } from 'react';

import { CloudOffIcon } from './CloudOffIcon';

interface ServerStatusIndicatorProps {
  isServerUnavailable: boolean;
}

export const ServerStatusIndicator: FC<ServerStatusIndicatorProps> = ({ isServerUnavailable }) => {
  if (!isServerUnavailable) {
    return null;
  }

  return (
    <span className="layout-header__server-status" role="img" aria-label="Сервер недоступен" title="Сервер недоступен">
      <CloudOffIcon />
    </span>
  );
};
