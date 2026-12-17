import type { FC } from 'react';

import { Suspense } from 'react';

import { useAuth } from '../../../../features/auth';
import { Layout } from '../../../ui/Layout';
import { AppLoading } from '../AppLoading';

export const AppRootRoute: FC = () => {
  const { status } = useAuth();

  if (status === 'loading') {
    return <AppLoading message="Восстанавливаем сессию…" />;
  }

  return (
    <Suspense fallback={<AppLoading message="Загружаем экран…" />}>
      <Layout />
    </Suspense>
  );
};
