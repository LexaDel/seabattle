import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Icon } from './Icon';

describe('Icon', () => {
  it('renders an inline svg with the selected icon', () => {
    const { container } = render(<Icon name="anchor" />);

    const svg = container.querySelector('svg');

    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg?.querySelector('circle')).not.toBeNull();
  });

  it('applies size and custom class names', () => {
    const { container, rerender } = render(<Icon name="check" size="sm" className="custom-icon" />);

    const svg = container.querySelector('svg');
    expect(svg?.classList.contains('ui-icon')).toBe(true);
    expect(svg?.classList.contains('ui-icon--sm')).toBe(true);
    expect(svg?.classList.contains('custom-icon')).toBe(true);

    rerender(<Icon name="check" />);

    const rerenderedSvg = container.querySelector('svg');
    expect(rerenderedSvg?.classList.contains('ui-icon--md')).toBe(true);
  });

  it('renders users icon', () => {
    const { container } = render(<Icon name="users" />);

    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.querySelector('circle')).not.toBeNull();
    expect(svg?.querySelectorAll('path')).toHaveLength(3);
  });

  it('renders trash icon', () => {
    const { container } = render(<Icon name="trash" />);

    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.querySelectorAll('path')).toHaveLength(3);
    expect(svg?.querySelectorAll('line')).toHaveLength(2);
  });
});
