import type { FC } from 'react';

import { Header } from './Header';
import { MainContent } from './MainContent';

import './Layout.scss';

export const Layout: FC = () => (
  <div className="layout">
    <Header />
    <MainContent />
  </div>
);
