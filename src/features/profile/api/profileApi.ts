import type { ProfileStats } from '../model/types';

import { apiRequest } from '../../../shared/api';

export function getMyStats(accessToken: string): Promise<ProfileStats> {
  return apiRequest('/auth/me/stats', { accessToken });
}
