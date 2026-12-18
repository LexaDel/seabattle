import type { ReactNode } from 'react';

export function hasContent(value: ReactNode): boolean {
  return value !== undefined && value !== null && value !== '';
}
