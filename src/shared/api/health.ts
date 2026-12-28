import { apiRequest } from './http';

export interface HealthResponse {
  status: string;
  version?: string;
  buildId?: string;
  timestamp?: string;
}

export function getHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/health');
}
