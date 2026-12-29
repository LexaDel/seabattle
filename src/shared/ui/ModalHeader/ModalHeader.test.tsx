import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ModalHeader } from './index';

describe('ModalHeader', () => {
  it('renders h2 title with id and optional body description with descriptionId', () => {
    const { container } = render(
      <ModalHeader
        title="Приглашение в бой"
        id="title-1"
        description={<strong>Alice</strong>}
        descriptionId="desc-1"
      />,
    );

    const heading = screen.getByRole('heading', { level: 2, name: 'Приглашение в бой' });
    expect(heading.id).toBe('title-1');
    expect(heading.classList.contains('ui-modal-header__title')).toBe(true);

    const desc = document.getElementById('desc-1');
    expect(desc).not.toBeNull();
    expect(desc?.tagName).toBe('P');
    expect(desc?.classList.contains('ui-typography--body')).toBe(true);
    expect(desc?.textContent).toBe('Alice');
    expect(container.querySelector('.ui-modal-header')).not.toBeNull();
  });

  it('omits description element when description is undefined', () => {
    render(<ModalHeader title="Только заголовок" />);

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Только заголовок');
    expect(document.querySelector('.ui-modal-header__description')).toBeNull();
  });

  it('supports custom description variant and custom className', () => {
    render(<ModalHeader title="Добавить друга" description="Описание" descriptionVariant="small" className="custom" />);

    const desc = screen.getByText('Описание');
    expect(desc.classList.contains('ui-typography--small')).toBe(true);
    expect(document.querySelector('.ui-modal-header')?.classList.contains('custom')).toBe(true);
  });
});
