import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Typography } from './Typography';

describe('Typography', () => {
  it('renders a paragraph with body styles by default', () => {
    const { container } = render(<Typography>Основной текст</Typography>);
    const element = container.querySelector('p');

    expect(element?.textContent).toBe('Основной текст');
    expect(element?.classList.contains('ui-typography')).toBe(true);
    expect(element?.classList.contains('ui-typography--body')).toBe(true);
  });

  it('changes the element with as and applies the variant class', () => {
    render(
      <Typography as="h2" variant="h2">
        Заголовок
      </Typography>,
    );
    const heading = screen.getByRole('heading', { level: 2, name: 'Заголовок' });

    expect(heading.tagName).toBe('H2');
    expect(heading.classList.contains('ui-typography--h2')).toBe(true);
  });

  it('supports an inline element through as', () => {
    render(
      <Typography as="span" variant="small">
        Подпись
      </Typography>,
    );
    const text = screen.getByText('Подпись');

    expect(text.tagName).toBe('SPAN');
    expect(text.classList.contains('ui-typography--small')).toBe(true);
  });

  it('applies color and weight modifiers and keeps custom class and props', () => {
    render(
      <Typography
        as="div"
        variant="mono"
        color="secondary"
        weight="semibold"
        className="custom"
        role="status"
        aria-live="polite"
      >
        ABC23456
      </Typography>,
    );
    const text = screen.getByRole('status');

    expect(text.textContent).toBe('ABC23456');
    expect(text.classList.contains('custom')).toBe(true);
    expect(text.classList.contains('ui-typography--color-secondary')).toBe(true);
    expect(text.classList.contains('ui-typography--weight-semibold')).toBe(true);
    expect(text.getAttribute('aria-live')).toBe('polite');
  });
});
