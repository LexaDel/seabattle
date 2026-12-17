import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Button } from './Button';

describe('Button visual styles', () => {
  it('renders a primary button when primary prop is true', () => {
    render(<Button primary>Primary</Button>);
    const button = screen.getByRole('button', { name: 'Primary' });

    expect(button.className).toContain('ui-button');
    expect(button.className).toContain('ui-button--primary');
    expect(button.className).toContain('ui-button--medium');
  });

  it('renders a secondary button when primary prop is false', () => {
    render(<Button primary={false}>Secondary</Button>);
    const button = screen.getByRole('button', { name: 'Secondary' });

    expect(button.className).toContain('ui-button');
    expect(button.className).toContain('ui-button--secondary');
    expect(button.className).toContain('ui-button--medium');
  });

  it('renders the requested variant explicitly', () => {
    const { rerender } = render(<Button variant="primary">Primary</Button>);
    let button = screen.getByRole('button', { name: 'Primary' });
    expect(button.className).toContain('ui-button--primary');

    rerender(<Button variant="secondary">Secondary</Button>);
    button = screen.getByRole('button', { name: 'Secondary' });
    expect(button.className).toContain('ui-button--secondary');
  });

  it('renders a link button without a size class', () => {
    render(<Button variant="link">Link</Button>);
    const button = screen.getByRole('button', { name: 'Link' });

    expect(button.className).toContain('ui-button');
    expect(button.className).toContain('ui-button--link');
    expect(button.className).not.toContain('ui-button--small');
    expect(button.className).not.toContain('ui-button--medium');
    expect(button.className).not.toContain('ui-button--large');
  });

  it.each(['small', 'medium', 'large'] as const)('applies the %s size class for a non-link button', (size) => {
    render(<Button size={size}>{size}</Button>);
    const button = screen.getByRole('button', { name: size });

    expect(button.className).toContain(`ui-button--${size}`);
  });

  it('renders a disabled button', () => {
    render(<Button disabled>Disabled</Button>);
    const button = screen.getByRole('button', { name: 'Disabled' });

    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it('applies a custom background color', () => {
    render(<Button backgroundColor="#00ff00">Colored</Button>);
    const button = screen.getByRole('button', { name: 'Colored' });

    expect((button as HTMLButtonElement).style.backgroundColor).toBe('rgb(0, 255, 0)');
  });

  it('merges a custom className', () => {
    render(<Button className="custom-button">Custom</Button>);
    const button = screen.getByRole('button', { name: 'Custom' });

    expect(button.className).toContain('ui-button');
    expect(button.className).toContain('custom-button');
  });
});
