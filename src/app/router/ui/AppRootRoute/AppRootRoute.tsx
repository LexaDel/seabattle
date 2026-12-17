import type { FC } from 'react';

import { Suspense } from 'react';
import { Outlet } from 'react-router';

import { useAuth } from '../../../../features/auth';
import { AppLoading } from '../AppLoading';

export const AppRootRoute: FC = () => {
  const { status } = useAuth();

  if (status === 'loading') {
    return <AppLoading message="Восстанавливаем сессию…" />;
  }

  return (
    <Suspense fallback={<AppLoading message="Загружаем экран…" />}>
      <Outlet />
    </Suspense>
  );
};
