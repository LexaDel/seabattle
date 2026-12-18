import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

  it('applies correct size classes', () => {
    render(<Button size="small">Small Button</Button>);
    const button = screen.getByRole('button', { name: 'Small Button' });
    expect(button.className).toContain('ui-button--small');
  });

  it('handles click events', async () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Click me</Button>);
    const button = screen.getByRole('button', { name: 'Click me' });

    await userEvent.click(button);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('disables button when disabled prop is true', () => {
    render(<Button disabled>Disabled Button</Button>);
    const button = screen.getByRole('button', { name: 'Disabled Button' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it('applies custom background color', () => {
    render(<Button backgroundColor="#ff0000">Colored Button</Button>);
    const button = screen.getByRole('button', { name: 'Colored Button' });
    expect((button as HTMLButtonElement).style.backgroundColor).toBe('rgb(255, 0, 0)');
  });

  it('renders with proper aria-label', () => {
    render(<Button>Test Button</Button>);
    const button = screen.getByRole('button', { name: 'Test Button' });
    expect(button.getAttribute('aria-label')).toBe('Test Button');
  });

  it('renders without aria-label when children is not a string', () => {
    render(
      <Button>
        <span>Button with JSX</span>
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Button with JSX' });
    expect(button.getAttribute('aria-label')).toBeNull();
  });
});
