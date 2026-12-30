import type { FC } from 'react';

import { render, screen, within } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Table } from './Table';

const ObjectRefHarness: FC = () => {
  const localRef = useRef<HTMLDivElement | null>(null);
  return (
    <Table ref={localRef} label="Obj ref">
      <div>Body</div>
    </Table>
  );
};

describe('Table', () => {
  it('renders children inside a labelled focusable scroll region', () => {
    render(
      <Table label="Rows region">
        <table>
          <tbody>
            <tr>
              <td>Cell A</td>
            </tr>
          </tbody>
        </table>
      </Table>,
    );

    const region = screen.getByRole('region', { name: 'Rows region' });
    expect(region.getAttribute('tabindex')).toBe('0');
    expect(within(region).getByText('Cell A')).toBeTruthy();
  });

  it('renders footer outside the scroll viewport and omits footer box when footer is undefined', () => {
    render(
      <Table label="With footer" footer={<button type="button">Next</button>}>
        <div>Body</div>
      </Table>,
    );

    const region = screen.getByRole('region', { name: 'With footer' });
    const footerBtn = screen.getByRole('button', { name: 'Next' });
    expect(within(region).queryByRole('button', { name: 'Next' })).toBeNull();
    expect(footerBtn.parentElement?.classList.contains('ui-table__footer')).toBe(true);

    const { container: emptyFooterContainer } = render(
      <Table label="Without footer">
        <div>Body</div>
      </Table>,
    );
    expect(emptyFooterContainer.querySelector('.ui-table__footer')).toBeNull();
  });

  it('applies custom maxHeight and forwards style and className', () => {
    render(
      <Table label="Sized" maxHeight={320} className="custom-table" style={{ background: 'red' }}>
        <div>Body</div>
      </Table>,
    );

    const region = screen.getByRole('region', { name: 'Sized' }) as HTMLElement;
    expect(region.style.maxHeight).toBe('320px');
    const root = region.parentElement as HTMLElement;
    expect(root.classList.contains('custom-table')).toBe(true);
    expect(root.style.background).toBe('red');

    render(
      <Table label="Sized string" maxHeight="50vh">
        <div>Body</div>
      </Table>,
    );
    expect((screen.getByRole('region', { name: 'Sized string' }) as HTMLElement).style.maxHeight).toBe('50vh');
  });

  it('resets inner scroll position only when resetScrollKey changes', () => {
    const { rerender } = render(
      <Table label="Resettable" resetScrollKey={1}>
        <div>Body</div>
      </Table>,
    );

    const region = screen.getByRole('region', { name: 'Resettable' }) as HTMLDivElement;
    region.scrollTop = 140;
    region.scrollLeft = 25;

    rerender(
      <Table label="Resettable" resetScrollKey={1}>
        <div>Body</div>
      </Table>,
    );
    expect(region.scrollTop).toBe(140);
    expect(region.scrollLeft).toBe(25);

    rerender(
      <Table label="Resettable" resetScrollKey={2}>
        <div>Body</div>
      </Table>,
    );
    expect(region.scrollTop).toBe(0);
    expect(region.scrollLeft).toBe(0);
  });

  it('supports callback and object refs for the scroll viewport', () => {
    const cbRef = vi.fn();
    const { unmount } = render(
      <Table label="Cb ref" ref={cbRef}>
        <div>Body</div>
      </Table>,
    );
    expect(cbRef).toHaveBeenCalledWith(expect.any(HTMLDivElement));
    unmount();
    expect(cbRef).toHaveBeenLastCalledWith(null);

    render(<ObjectRefHarness />);
    expect(screen.getByRole('region', { name: 'Obj ref' })).not.toBeNull();
  });
});
