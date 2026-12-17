import type { FC } from 'react';

import { useNavigate } from 'react-router';

import { useAuth } from '../../../../features/auth';
import { LazyHomePage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const HomeRoute: FC = () => {
  const { user, restoreError, resendVerification, retryRestore } = useAuth();
  const navigate = useNavigate();

  return (
    <LazyHomePage
      user={user === null ? null : { displayName: user.displayName, emailVerified: user.emailVerified }}
      restoreError={restoreError}
      onLocalGame={() => navigate(APP_PATHS.localGame)}
      onOnlineGame={() => navigate(APP_PATHS.onlineLobby)}
      onResendVerification={resendVerification}
      onRetryRestore={retryRestore}
    />
  );
};
