import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { Suspense } from 'react';
import { useTranslation } from '@/shared/i18n';

import { Layout } from '../../../ui/Layout';
import { AppLoading } from '../AppLoading';

export const AppRootRoute: FC = () => {
  const t = useTranslation();
  const { status } = useAuth();

  if (status === 'loading') {
    return <AppLoading message={t('loading.restoreSession')} />;
  }

  return (
    <Suspense fallback={<AppLoading message={t('loading.screen')} />}>
      <Layout />
    </Suspense>
  );
};