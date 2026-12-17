import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useAuth } from './useAuth';

function AuthProbe() {
  useAuth();
  return null;
}

describe('useAuth', () => {
  it('throws when used outside of AuthProvider', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<AuthProbe />)).toThrow('useAuth must be used within AuthProvider');

    consoleError.mockRestore();
  });
});
