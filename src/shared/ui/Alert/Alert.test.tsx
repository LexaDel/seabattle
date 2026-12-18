import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Alert } from './Alert';

describe('Alert', () => {
  it('renders error alert with alert role', () => {
    render(<Alert variant="error">Ошибка</Alert>);

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Ошибка');
    expect(alert.className).toContain('ui-alert--error');
  });

  it('renders success alert with status role and icon', () => {
    render(
      <Alert variant="success" icon="!">
        Готово
      </Alert>,
    );

    const alert = screen.getByRole('status');
    expect(alert.textContent).toContain('Готово');
    expect(alert.className).toContain('ui-alert--success');
    expect(screen.getByText('!')).toBeTruthy();
  });
});
