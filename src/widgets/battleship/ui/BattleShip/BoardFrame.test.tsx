import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BoardFrame } from './BoardFrame';

describe('BoardFrame', () => {
  it('renders children inside board frame', () => {
    const { container } = render(
      <BoardFrame>
        <div data-testid="child">content</div>
      </BoardFrame>,
    );

    expect(screen.getByTestId('child')).toBeTruthy();
    expect(container.querySelector('.board')).toBeTruthy();
  });
});
