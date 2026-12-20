import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BoardPlayerName } from './BoardPlayerName';

describe('BoardPlayerName', () => {
  it('renders player name', () => {
    render(<BoardPlayerName name="Alice" active={false} />);

    expect(screen.getByText('Alice')).toBeTruthy();
  });

  it('uses primary color when active and muted when inactive', () => {
    const { rerender, container } = render(<BoardPlayerName name="Alice" active={true} />);

    expect((container.firstElementChild as HTMLElement).className).toContain('ui-typography--color-primary');

    rerender(<BoardPlayerName name="Alice" active={false} />);

    expect((container.firstElementChild as HTMLElement).className).toContain('ui-typography--color-muted');
  });
});
