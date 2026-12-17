export const APP_PATHS = {
  home: '/',
  localGame: '/local',
  onlineLobby: '/online',
  profile: '/profile',
  login: '/login',
  signin: '/signin',
  verifyEmail: '/verify-email',
  resetPassword: '/reset-password',
  uiShowcase: '/ui-showcase',
  legacyAuth: '/auth',
  legacyRegister: '/auth/register',
  legacyForgotPassword: '/auth/forgot-password',
} as const;

export type AppPath = (typeof APP_PATHS)[keyof typeof APP_PATHS];
