import type { FC } from 'react';

import { IncomingBattleInviteModal } from '@/features/friends';
import { useNavigate } from 'react-router';

import { APP_PATHS } from '../../router';
import { Header } from './Header';
import { MainContent } from './MainContent';

import './Layout.scss';

export const Layout: FC = () => {
  const navigate = useNavigate();
  const handleOpenOnlineLobby = () => {
    navigate(APP_PATHS.onlineLobby);
  };

  return (
    <div className="layout">
      <Header />
      <MainContent />
      <IncomingBattleInviteModal onOpenOnlineLobby={handleOpenOnlineLobby} />
    </div>
  );
};
