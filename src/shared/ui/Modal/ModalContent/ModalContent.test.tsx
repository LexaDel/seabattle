import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ModalContent } from './index';

describe('ModalContent', () => {
  it('renders children with ui-modal-content class and forwards html props', () => {
    const { container } = render(
      <ModalContent id="body-1" data-testid="content" className="custom">
        <p>Тело модального окна</p>
      </ModalContent>,
    );

    const content = screen.getByTestId('content');
    expect(content.id).toBe('body-1');
    expect(content.textContent).toBe('Тело модального окна');
    expect(content.classList.contains('ui-modal-content')).toBe(true);
    expect(content.classList.contains('custom')).toBe(true);
    expect(container.firstChild).toBe(content);
  });
});
