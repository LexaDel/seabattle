import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Panel } from './Panel';

describe('Panel', () => {
  it('renders children', () => {
    render(<Panel>Содержимое</Panel>);

    expect(screen.getByText('Содержимое')).toBeTruthy();
  });

  it('renders title and hint when provided', () => {
    render(
      <Panel title="Заголовок" hint="Подсказка">
        Содержимое
      </Panel>,
    );

    expect(screen.getByRole('heading', { name: 'Заголовок' })).toBeTruthy();
    expect(screen.getByText('Подсказка')).toBeTruthy();
  });

  it('does not render header when title and hint are not provided', () => {
    const { container } = render(<Panel>Содержимое</Panel>);

    expect(container.querySelector('.ui-panel__header')).toBeNull();
  });
});
