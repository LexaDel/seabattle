import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AuthNotice } from './AuthNotice';

describe('AuthNotice', () => {
  it('renders a default notice with optional actions', () => {
    render(
      <AuthNotice title="Готово" actions={<button type="button">Продолжить</button>}>
        Текст сообщения
      </AuthNotice>,
    );

    expect(screen.getByRole('heading', { name: 'Готово' })).toBeTruthy();
    expect(screen.getByText('Текст сообщения')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders an error notice without actions', () => {
    render(
      <AuthNotice title="Ошибка" tone="error">
        Описание ошибки
      </AuthNotice>,
    );

    expect(screen.getByRole('alert').textContent).toBe('Описание ошибки');
    expect(screen.queryByRole('button')).toBeNull();
  });
});
