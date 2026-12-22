import { useRef } from 'react';

import type { PlacementPreview } from './getPlacementPreview';

import { getPreviewKey } from './placementDragUtils';

export function useDragPreview(onPreviewChange: (preview: PlacementPreview | null) => void) {
  const previewKeyRef = useRef<string | null>(null);

  const applyPreview = (preview: PlacementPreview | null) => {
    const key = getPreviewKey(preview);
    if (previewKeyRef.current === key) {
      return;
    }

    previewKeyRef.current = key;
    onPreviewChange(preview);
  };

  const clearPreview = () => {
    previewKeyRef.current = null;
    onPreviewChange(null);
  };

  return {
    applyPreview,
    clearPreview,
  };
}
