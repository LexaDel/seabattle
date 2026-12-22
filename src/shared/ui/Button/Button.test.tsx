import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Button } from './Button';

describe('Button', () => {
  it('renders button with correct text', () => {
    render(<Button>Click me</Button>);
    const button = screen.getByRole('button', { name: 'Click me' });
    expect(button).toBeTruthy();
    expect(button.textContent).toBe('Click me');
  });

  it('applies primary class when primary prop is true', () => {
    render(<Button primary>Primary Button</Button>);
    const button = screen.getByRole('button', { name: 'Primary Button' });
    expect(button.className).toContain('ui-button--primary');
  });

  it('applies secondary class when primary prop is false', () => {
    render(<Button primary={false}>Secondary Button</Button>);
    const button = screen.getByRole('button', { name: 'Secondary Button' });
    expect(button.className).toContain('ui-button--secondary');
  });

  it('applies requested variant classes', () => {
    const { rerender } = render(<Button variant="danger">Danger</Button>);
    expect(screen.getByRole('button', { name: 'Danger' }).className).toContain('ui-button--danger');

    rerender(<Button variant="ghost">Ghost</Button>);
    expect(screen.getByRole('button', { name: 'Ghost' }).className).toContain('ui-button--ghost');

    rerender(<Button variant="link">Link</Button>);
    expect(screen.getByRole('button', { name: 'Link' }).className).toContain('ui-button--link');
  });

  it('applies size classes and keeps link without size class', () => {
    const { rerender } = render(<Button size="small">Small</Button>);
    expect(screen.getByRole('button', { name: 'Small' }).className).toContain('ui-button--small');

    rerender(<Button size="sm">Compact</Button>);
    expect(screen.getByRole('button', { name: 'Compact' }).className).toContain('ui-button--sm');

    rerender(
      <Button variant="link" size="small">
        Link
      </Button>,
    );
    const link = screen.getByRole('button', { name: 'Link' });
    expect(link.className).toContain('ui-button--link');
    expect(link.className).not.toContain('ui-button--small');
  });

  it('applies block class', () => {
    render(<Button block>Block</Button>);
    expect(screen.getByRole('button', { name: 'Block' }).className).toContain('ui-button--block');
  });

  it('handles click events', async () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Click me</Button>);

    await userEvent.click(screen.getByRole('button', { name: 'Click me' }));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('disables button when disabled prop is true', () => {
    render(<Button disabled>Disabled Button</Button>);
    expect((screen.getByRole('button', { name: 'Disabled Button' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('renders with proper aria-label', () => {
    render(<Button>Test Button</Button>);
    expect(screen.getByRole('button', { name: 'Test Button' }).getAttribute('aria-label')).toBe('Test Button');
  });

  it('renders without aria-label when children is not a string', () => {
    render(
      <Button>
        <span>Button with JSX</span>
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'Button with JSX' }).getAttribute('aria-label')).toBeNull();
  });

  it('forwards ref to the button element', () => {
    const ref = createRef<HTMLButtonElement>();

    render(<Button ref={ref}>Ref</Button>);

    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
    expect(ref.current?.textContent).toBe('Ref');
  });

  it('renders icon before and after label and keeps custom aria-label', () => {
    const { rerender } = render(
      <Button icon={<svg data-testid="icon" />} aria-label="Custom">
        Label
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Custom' });
    expect(button.getAttribute('aria-label')).toBe('Custom');
    expect(button.querySelectorAll('.ui-button__icon')).toHaveLength(1);
    expect(button.textContent).toContain('Label');

    rerender(
      <Button icon={<svg data-testid="icon" />} iconPosition="end" aria-label="Custom end">
        Label
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'Custom end' }).querySelectorAll('.ui-button__icon')).toHaveLength(1);
  });

  it('renders icon-only button without label span', () => {
    render(<Button icon={<svg data-testid="icon" />} aria-label="Icon only" />);

    const button = screen.getByRole('button', { name: 'Icon only' });
    expect(button.querySelector('.ui-button__label')).toBeNull();
    expect(button.querySelector('.ui-button__icon')).not.toBeNull();
  });
});
