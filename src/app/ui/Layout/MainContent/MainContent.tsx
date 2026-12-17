import type { FC } from 'react';

import { Outlet } from 'react-router';

import './MainContent.scss';

export const MainContent: FC = () => (
  <main className="layout-content">
    <Outlet />
  </main>
);
