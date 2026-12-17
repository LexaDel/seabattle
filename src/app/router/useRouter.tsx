import { useRef } from 'react';
import { createBrowserRouter, createRoutesFromElements, Navigate, Route } from 'react-router';

import { APP_PATHS } from './config/paths';
import { getRouterBasename } from './lib/getRouterBasename';
import { AppRootRoute } from './ui/AppRootRoute';
import { AuthDeepLinkRedirect } from './ui/AuthDeepLinkRedirect';
import { AuthRoute } from './ui/AuthRoute';
import { HomeRoute } from './ui/HomeRoute';
import { LocalGameRoute } from './ui/LocalGameRoute';
import { OnlineLobbyRoute } from './ui/OnlineLobbyRoute';
import { ProfileRoute } from './ui/ProfileRoute';
import { Protected } from './ui/Protected';
import { RegisterRoute } from './ui/RegisterRoute';
import { UiShowcaseRoute } from './ui/UiShowcaseRoute';

export type CreatedRouter = ReturnType<typeof createBrowserRouter>;
export type RouterFactory = () => CreatedRouter;

export function useRouter(): RouterFactory {
  const routerRef = useRef<CreatedRouter | null>(null);

  return () => {
    if (routerRef.current !== null) {
      return routerRef.current;
    }

    const routes = createRoutesFromElements(
      <Route Component={AppRootRoute}>
        <Route Component={HomeRoute} path={APP_PATHS.home} />
        <Route Component={LocalGameRoute} path={APP_PATHS.localGame} />
        <Route element={<Protected requireVerifiedEmail />}>
          <Route Component={OnlineLobbyRoute} path={APP_PATHS.onlineLobby} />
          <Route Component={ProfileRoute} path={APP_PATHS.profile} />
        </Route>
        <Route Component={AuthRoute} path={APP_PATHS.login} />
        <Route Component={RegisterRoute} path={APP_PATHS.signin} />
        <Route element={<AuthDeepLinkRedirect mode="forgot-password" />} path={APP_PATHS.legacyForgotPassword} />
        <Route element={<AuthDeepLinkRedirect mode="verify-email" />} path={APP_PATHS.verifyEmail} />
        <Route element={<AuthDeepLinkRedirect mode="reset-password" />} path={APP_PATHS.resetPassword} />
        <Route element={<Navigate replace to={APP_PATHS.login} />} path={APP_PATHS.legacyAuth} />
        <Route element={<Navigate replace to={APP_PATHS.signin} />} path={APP_PATHS.legacyRegister} />
        <Route Component={UiShowcaseRoute} path={APP_PATHS.uiShowcase} />
        <Route element={<Navigate replace to={APP_PATHS.home} />} path="*" />
      </Route>,
    );

    routerRef.current = createBrowserRouter(routes, { basename: getRouterBasename() });

    return routerRef.current;
  };
}
