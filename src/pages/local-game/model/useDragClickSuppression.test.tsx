import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useDragClickSuppression } from './useDragClickSuppression';

function TestApp({ onTargetClick }: { onTargetClick: () => void }) {
  const { onClickCapture, suppressNextClick } = useDragClickSuppression();

  return (
    <div onClickCapture={onClickCapture}>
      <button data-testid="arm" onClick={suppressNextClick} type="button">
        Arm
      </button>
      <button data-testid="target" onClick={onTargetClick} type="button">
        Target
      </button>
    </div>
  );
}

describe('useDragClickSuppression', () => {
  it('prevents the next click after suppressNextClick is called', () => {
    const handleClick = vi.fn();
    const { getByTestId } = render(<TestApp onTargetClick={handleClick} />);

    getByTestId('arm').click();
    getByTestId('target').click();

    expect(handleClick).not.toHaveBeenCalled();
  });

  it('allows subsequent clicks after one suppressed click', () => {
    const handleClick = vi.fn();
    const { getByTestId } = render(<TestApp onTargetClick={handleClick} />);

    getByTestId('arm').click();
    getByTestId('target').click();
    getByTestId('target').click();

    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
