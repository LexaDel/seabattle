import type { AuthScreenMode } from '../../../pages/auth';

export interface AuthRouteState {
  mode?: AuthScreenMode;
  token?: string;
}
