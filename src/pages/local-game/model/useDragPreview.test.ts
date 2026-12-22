import { renderHook } from '@testing-library/react';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useDragPreview } from './useDragPreview';

const previewA = { valid: true, cells: [{ x: 0, y: 0 }] };
const previewB = { valid: false, cells: [{ x: 0, y: 0 }] };

describe('useDragPreview', () => {
  it('calls onPreviewChange when a different preview is applied', () => {
    const onPreviewChange = vi.fn();
    const { result } = renderHook(() => useDragPreview(onPreviewChange));

    act(() => result.current.applyPreview(previewA));
    expect(onPreviewChange).toHaveBeenCalledTimes(1);
    expect(onPreviewChange).toHaveBeenLastCalledWith(previewA);

    act(() => result.current.applyPreview(previewB));
    expect(onPreviewChange).toHaveBeenCalledTimes(2);
    expect(onPreviewChange).toHaveBeenLastCalledWith(previewB);
  });

  it('skips onPreviewChange when the same preview is applied again', () => {
    const onPreviewChange = vi.fn();
    const { result } = renderHook(() => useDragPreview(onPreviewChange));

    act(() => result.current.applyPreview(previewA));
    act(() => result.current.applyPreview(previewA));

    expect(onPreviewChange).toHaveBeenCalledTimes(1);
  });

  it('calls onPreviewChange with null on clearPreview', () => {
    const onPreviewChange = vi.fn();
    const { result } = renderHook(() => useDragPreview(onPreviewChange));

    act(() => result.current.applyPreview(previewA));
    act(() => result.current.clearPreview());

    expect(onPreviewChange).toHaveBeenLastCalledWith(null);
  });
});
