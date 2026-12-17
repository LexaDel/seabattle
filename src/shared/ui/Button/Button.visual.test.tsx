import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Button } from './Button';

describe('Button visual styles', () => {
  it('renders primary button with expected classes', () => {
    render(<Button primary>Primary Button</Button>);
    const button = screen.getByRole('button', { name: 'Primary Button' });

    expect(button.className).toContain('ui-button');
    expect(button.className).toContain('ui-button--primary');
  });

  it('renders secondary button with expected classes', () => {
    render(<Button primary={false}>Secondary Button</Button>);
    const button = screen.getByRole('button', { name: 'Secondary Button' });

    expect(button.className).toContain('ui-button');
    expect(button.className).toContain('ui-button--secondary');
  });
});