import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ServerStatusIndicator } from './ServerStatusIndicator';

describe('ServerStatusIndicator', () => {
  it('renders nothing when server is available', () => {
    const { container } = render(<ServerStatusIndicator isServerUnavailable={false} />);

    expect(container.firstChild).toBeNull();
  });

  it('renders cloud-off indicator when server is unavailable', () => {
    render(<ServerStatusIndicator isServerUnavailable />);

    expect(screen.getByRole('img', { name: 'Сервер недоступен' })).toBeTruthy();
  });
});
