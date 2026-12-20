import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Card } from './Card';

describe('Card', () => {
  it('renders children and merges className', () => {
    render(<Card className="custom">Content</Card>);

    const card = screen.getByText('Content');
    expect(card.className).toContain('ui-card');
    expect(card.className).toContain('custom');
  });
});
