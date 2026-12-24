import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ServerStatusIndicator } from './ServerStatusIndicator';

describe('ServerStatusIndicator', () => {
  it('renders nothing when server is available', () => {
    const { container } = render(
      <I18nTestProvider>
        <ServerStatusIndicator isServerUnavailable={false} />
      </I18nTestProvider>,
    );

    expect(container.firstChild).toBeNull();
  });

  it('renders cloud-off indicator when server is unavailable', () => {
    render(
      <I18nTestProvider>
        <ServerStatusIndicator isServerUnavailable />
      </I18nTestProvider>,
    );

    expect(screen.getByRole('img', { name: 'Сервер недоступен' })).toBeTruthy();
  });
});
