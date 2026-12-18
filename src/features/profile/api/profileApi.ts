import { apiRequest } from '@/shared/api';

import type { ProfileStats } from '../model';

export function getMyStats(accessToken: string): Promise<ProfileStats> {
  return apiRequest('/auth/me/stats', { accessToken });
}
