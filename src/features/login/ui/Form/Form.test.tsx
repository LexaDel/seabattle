import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Form } from './Form';

describe('Form', () => {
  it('links the label to a text input with the given id', () => {
    render(<Form title="Введите имя игрока" id="player-1" />);

    const input = screen.getByLabelText('Введите имя игрока') as HTMLInputElement;

    expect(input.id).toBe('player-1');
    expect(input.type).toBe('text');
    expect(input.placeholder).toBe('player-1');
  });
});
