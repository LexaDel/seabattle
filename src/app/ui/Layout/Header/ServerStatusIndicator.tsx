import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';

import { CloudOffIcon } from './CloudOffIcon';

interface ServerStatusIndicatorProps {
  isServerUnavailable: boolean;
}

export const ServerStatusIndicator: FC<ServerStatusIndicatorProps> = ({ isServerUnavailable }) => {
  const t = useTranslation();

  if (!isServerUnavailable) {
    return null;
  }

  const label = t('server.unavailable');

  return (
    <span className="layout-header__server-status" role="img" aria-label={label} title={label}>
      <CloudOffIcon />
    </span>
  );
};
