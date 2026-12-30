import { lazyPage } from '../lib/lazyPage';

export const LazyHomePage = lazyPage(() => import('@/pages/home'));
export const LazyLocalGamePage = lazyPage(() => import('@/pages/local-game'));
export const LazyAuthPage = lazyPage(() => import('@/pages/auth'));
export const LazyRegisterPage = lazyPage(() => import('@/pages/register'));
export const LazyOnlineLobbyPage = lazyPage(() => import('@/pages/online-lobby'));
export const LazyProfilePage = lazyPage(() => import('@/pages/profile'));
export const LazyHistoryPage = lazyPage(() => import('@/pages/history'));
export const LazyRatingPage = lazyPage(() => import('@/pages/rating'));
