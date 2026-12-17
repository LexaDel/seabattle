import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Input } from './Input';

describe('Input visual styles', () => {
  it('renders a plain input with the base class', () => {
    render(<Input placeholder="Plain" />);
    const input = screen.getByPlaceholderText('Plain');

    expect(input.tagName).toBe('INPUT');
    expect(input.className).toContain('ui-input');
  });

  it('renders a labeled input wrapped in a field', () => {
    render(<Input id="email" label="Email" />);
    const input = screen.getByLabelText('Email');

    expect(input.className).toContain('ui-input');
    expect(input.closest('label')?.className).toContain('ui-field');
    expect(screen.getByText('Email').className).toContain('ui-field-label');
  });

  it('renders a hint below the input', () => {
    render(<Input aria-label="Name" hint="Your display name" />);
    const hint = screen.getByText('Your display name');

    expect(hint.className).toContain('ui-field-hint');
    expect(hint.tagName).toBe('P');
  });

  it('renders an error state on the input and an alert message', () => {
    render(<Input aria-label="Code" error="Invalid code" />);
    const input = screen.getByLabelText('Code');
    const error = screen.getByRole('alert');

    expect(input.className).toContain('ui-input');
    expect(input.className).toContain('ui-input--error');
    expect(error.textContent).toBe('Invalid code');
    expect(error.className).toContain('ui-field-error');
  });

  it('renders label, hint and error together', () => {
    render(<Input id="password" label="Password" hint="At least 8 characters" error="Too short" />);

    const input = screen.getByLabelText(/Password/);

    expect(screen.getByText('Password').className).toContain('ui-field-label');
    expect(input.className).toContain('ui-input');
    expect(input.className).toContain('ui-input--error');
    expect(screen.getByText('At least 8 characters').className).toContain('ui-field-hint');
    expect(screen.getByRole('alert').textContent).toBe('Too short');
  });

  it('merges a custom className', () => {
    render(<Input aria-label="Search" className="custom-input" />);
    const input = screen.getByLabelText('Search');

    expect(input.className).toContain('ui-input');
    expect(input.className).toContain('custom-input');
  });

  it('renders a disabled input', () => {
    render(<Input aria-label="Locked" disabled />);
    const input = screen.getByLabelText('Locked');

    expect((input as HTMLInputElement).disabled).toBe(true);
  });
});
