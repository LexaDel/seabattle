import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

import { useAuthStore } from '../features/auth/model/authStore';

afterEach(() => {
  cleanup();
  useAuthStore.getState().clearTokens();
});
