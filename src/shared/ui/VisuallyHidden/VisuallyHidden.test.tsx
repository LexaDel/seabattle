import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { VisuallyHidden } from './index';

describe('VisuallyHidden', () => {
  it('renders a span with ui-visually-hidden class by default', () => {
    const { container } = render(<VisuallyHidden>Скрытая подпись</VisuallyHidden>);
    const element = container.querySelector('span.ui-visually-hidden');

    expect(element).not.toBeNull();
    expect(element?.textContent).toBe('Скрытая подпись');
  });

  it('supports as="p" with polite live region attributes', () => {
    render(
      <VisuallyHidden as="p" aria-live="polite" aria-atomic="true">
        Друг удалён
      </VisuallyHidden>,
    );
    const text = screen.getByText('Друг удалён');

    expect(text.tagName).toBe('P');
    expect(text.getAttribute('aria-live')).toBe('polite');
    expect(text.getAttribute('aria-atomic')).toBe('true');
    expect(text.classList.contains('ui-visually-hidden')).toBe(true);
  });

  it('keeps id, custom className and passes extra props', () => {
    render(
      <VisuallyHidden id="reason-1" className="custom" data-testid="hidden-reason">
        Недоступно
      </VisuallyHidden>,
    );
    const element = screen.getByTestId('hidden-reason');

    expect(element.tagName).toBe('SPAN');
    expect(element.id).toBe('reason-1');
    expect(element.classList.contains('ui-visually-hidden')).toBe(true);
    expect(element.classList.contains('custom')).toBe(true);
  });
});
