import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TurnLabel } from './TurnLabel';

describe('TurnLabel', () => {
  it('renders the current turn and reserves width for the longest player label', () => {
    const { container } = render(<TurnLabel playerNames={['Alice', 'Bob']} currentPlayerName={'Bob'} />);

    expect(container.querySelector('.turn-label__current')?.textContent).toBe('Ход: Bob');
    expect(container.querySelector('.turn-label__sizer')?.textContent).toBe('Ход: Alice');
    expect(container.querySelector('.turn-label__sizer')?.getAttribute('aria-hidden')).toBe('true');
  });
});
