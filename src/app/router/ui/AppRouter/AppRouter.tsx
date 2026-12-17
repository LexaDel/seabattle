import type { FC } from 'react';

import { RouterProvider } from 'react-router';

import { useRouter } from '../../useRouter';

export const AppRouter: FC = () => {
  const ensureRouter = useRouter();

  return <RouterProvider router={ensureRouter()} />;
};
