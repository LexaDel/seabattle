import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Avatar } from './Avatar';

describe('Avatar', () => {
  it('renders content', () => {
    render(<Avatar>AB</Avatar>);

    expect(screen.getByText('AB').className).toContain('ui-avatar');
  });

  it('applies size classes', () => {
    const { rerender } = render(<Avatar size="sm">S</Avatar>);
    expect(screen.getByText('S').className).toContain('ui-avatar--sm');

    rerender(<Avatar size="lg">L</Avatar>);
    expect(screen.getByText('L').className).toContain('ui-avatar--lg');
  });
});
