import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FormField } from './FormField';

describe('FormField', () => {
  it('renders label, hint and children', () => {
    render(
      <FormField label="Email" hint="Подсказка" htmlFor="email" hintId="email-hint">
        <input id="email" aria-describedby="email-hint" />
      </FormField>,
    );

    expect(screen.getByText('Email')).toBeTruthy();
    expect(screen.getByText('Подсказка')).toBeTruthy();
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });

  it('shows error instead of hint', () => {
    render(
      <FormField label="Email" hint="Подсказка" error="Ошибка" errorId="email-error">
        <input id="email" />
      </FormField>,
    );

    expect(screen.queryByText('Подсказка')).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('Ошибка');
  });
});
