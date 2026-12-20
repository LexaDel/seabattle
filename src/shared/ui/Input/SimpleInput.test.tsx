import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';

import { SimpleInput } from './SimpleInput';

describe('SimpleInput', () => {
  it('renders an input with base class', () => {
    render(<SimpleInput aria-label="Name" />);

    const input = screen.getByLabelText('Name');

    expect(input.tagName).toBe('INPUT');
    expect(input.className).toContain('ui-input');
  });

  it('applies error and valid classes', () => {
    const { rerender } = render(<SimpleInput aria-label="Name" error />);

    const input = screen.getByLabelText('Name');
    expect(input.className).toContain('ui-input--error');
    expect(input.className).not.toContain('ui-input--valid');

    rerender(<SimpleInput aria-label="Name" valid />);
    expect(screen.getByLabelText('Name').className).toContain('ui-input--valid');

    rerender(<SimpleInput aria-label="Name" error valid />);
    expect(screen.getByLabelText('Name').className).toContain('ui-input--error');
    expect(screen.getByLabelText('Name').className).not.toContain('ui-input--valid');
  });

  it('sets aria-invalid when error is present', () => {
    const { rerender } = render(<SimpleInput aria-label="Name" error />);

    expect(screen.getByLabelText('Name').getAttribute('aria-invalid')).toBe('true');

    rerender(<SimpleInput aria-label="Name" aria-invalid="grammar" />);
    expect(screen.getByLabelText('Name').getAttribute('aria-invalid')).toBe('grammar');
  });

  it('merges custom className and forwards ref', () => {
    const ref = createRef<HTMLInputElement>();

    render(<SimpleInput ref={ref} aria-label="Name" className="custom-input" />);

    const input = screen.getByLabelText('Name');
    expect(input.className).toContain('ui-input');
    expect(input.className).toContain('custom-input');
    expect(ref.current).toBe(input);
  });

  it('applies the code variant class', () => {
    render(<SimpleInput aria-label="Code" variant="code" />);

    expect(screen.getByLabelText('Code').className).toContain('ui-input--code');
  });
});
