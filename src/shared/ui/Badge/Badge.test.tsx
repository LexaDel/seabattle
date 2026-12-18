import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Badge } from './Badge';

describe('Badge', () => {
  it('renders content and variant class', () => {
    render(<Badge variant="win">Победа</Badge>);

    const badge = screen.getByText('Победа');
    expect(badge.className).toContain('ui-badge');
    expect(badge.className).toContain('ui-badge--win');
  });

  it('supports all variants', () => {
    const { rerender } = render(<Badge variant="loss">Поражение</Badge>);
    expect(screen.getByText('Поражение').className).toContain('ui-badge--loss');

    rerender(<Badge variant="draw">Ничья</Badge>);
    expect(screen.getByText('Ничья').className).toContain('ui-badge--draw');

    rerender(<Badge variant="tag">Тег</Badge>);
    expect(screen.getByText('Тег').className).toContain('ui-badge--tag');
  });
});
