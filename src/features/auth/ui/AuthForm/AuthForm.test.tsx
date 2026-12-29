import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AuthForm } from './AuthForm';

interface RenderOptions {
  error?: string | null;
  submitting?: boolean;
  withLinks?: boolean;
}

function renderForm(options: RenderOptions = {}) {
  const onSubmit = vi.fn((event: { preventDefault: () => void }) => {
    event.preventDefault();
  });

  render(
    <AuthForm
      title="Заголовок"
      subtitle="Подзаголовок"
      onSubmit={onSubmit}
      error={options.error ?? null}
      submitting={options.submitting ?? false}
      submitLabel="Отправить"
      submittingLabel="Отправляем…"
      links={options.withLinks === false ? undefined : <button type="button">Ссылка</button>}
    >
      <label>
        Поле
        <input name="field" />
      </label>
    </AuthForm>,
  );

  return { onSubmit };
}

describe('AuthForm', () => {
  it('renders the form, submit button and links', async () => {
    const user = userEvent.setup({ delay: null });
    const { onSubmit } = renderForm();

    expect(screen.getByRole('heading', { name: 'Заголовок' })).toBeTruthy();
    expect(screen.getByText('Подзаголовок')).toBeTruthy();
    expect(screen.getByLabelText('Поле')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ссылка' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Отправить' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('shows an error and disabled submitting state', () => {
    renderForm({ error: 'Ошибка', submitting: true, withLinks: false });

    expect(screen.getByRole('alert').textContent).toBe('Ошибка');
    expect((screen.getByRole('button', { name: 'Отправляем…' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText('Ссылка')).toBeNull();
  });
});
