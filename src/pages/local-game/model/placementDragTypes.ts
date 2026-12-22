import type { IShip, ORIENTATION, Row } from '@seabattle/game-core';
import type { Coordinate } from '@seabattle/game-core';
import type { RefObject } from 'react';

import type { PlacedShipInfo } from './getPlacedShipInfo';
import type { PlacementPreview } from './getPlacementPreview';

export type PlacementDragAction = 'move' | 'remove' | 'cancel';

export interface UsePlacementDragParams {
  boardRef: RefObject<HTMLDivElement | null>;
  field: Row[];
  ships: Map<number, IShip>;
  placedShipIds: Set<number>;
  selectedShipId: number | null;
  previewCell: Coordinate | null;
  orientation: ORIENTATION;
  onDragStart: () => void;
  onPreviewChange: (preview: PlacementPreview | null) => void;
  onDropPlaced: (
    info: PlacedShipInfo,
    action: PlacementDragAction,
    target: Coordinate | null,
    orientation: ORIENTATION,
  ) => void;
  onDropDock: (shipId: number, target: Coordinate | null, orientation: ORIENTATION) => void;
}

export interface DragSession {
  pointerId: number;
  kind: 'placed' | 'dock';
  startClientX: number;
  startClientY: number;
  captureTarget: HTMLElement;
  active: boolean;
  placed?: PlacedShipInfo;
  shipId: number;
  size: number;
  orientation: ORIENTATION;
  action: PlacementDragAction;
  target: Coordinate | null;
}

export interface DropLocation {
  cell: Coordinate | null;
  overField: boolean;
}
