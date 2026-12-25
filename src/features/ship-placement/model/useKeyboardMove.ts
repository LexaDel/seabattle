import type { LocalizedMessage } from '@/shared/i18n';
import type { Coordinate, Row } from '@seabattle/game-core';
import type { Dispatch, SetStateAction } from 'react';

import { getCellCoordinate } from '@/entities/cell';
import { useState } from 'react';

import type { PlacedShipInfo } from './getPlacedShipInfo';
import type { PlacementPreview } from './getPlacementPreview';
import type { SetPlacementStatusMessage } from './placementBoardUtils';

import { getPlacedShipInfo } from './getPlacedShipInfo';
import { movePlacedShip } from './movePlacedShip';
import { clampCell, createPlacementStatusMessage } from './placementBoardUtils';

interface KeyboardMoveState {
  info: PlacedShipInfo;
  origin: Coordinate;
  target: Coordinate;
}

interface UseKeyboardMoveParams {
  field: Row[];
  setField: Dispatch<SetStateAction<Row[]>>;
  setSelectedShipId: Dispatch<SetStateAction<number | null>>;
  setPreviewCell: Dispatch<SetStateAction<Coordinate | null>>;
  setStatusMessage: SetPlacementStatusMessage;
  isDragging: () => boolean;
  dragPreview: PlacementPreview | null;
}

export function useKeyboardMove({
  field,
  setField,
  setSelectedShipId,
  setPreviewCell,
  setStatusMessage,
  isDragging,
  dragPreview,
}: UseKeyboardMoveParams) {
  const [keyboardMove, setKeyboardMove] = useState<KeyboardMoveState | null>(null);
  const setStatus = (next: LocalizedMessage) => {
    setStatusMessage((prev) => createPlacementStatusMessage(prev, next));
  };

  const keyboardPreview = keyboardMove
    ? movePlacedShip(field, keyboardMove.info, keyboardMove.target, keyboardMove.info.orientation).preview
    : null;

  const startKeyboardMove = (x: number, y: number, deltaX: number, deltaY: number): Coordinate | null => {
    if (isDragging() || dragPreview) {
      return null;
    }

    const info = getPlacedShipInfo(field, x, y);
    if (!info) {
      return null;
    }

    const target = clampCell(field, { x: x + deltaX, y: y + deltaY });
    setKeyboardMove({ info, origin: { x, y }, target });
    setSelectedShipId(null);
    setPreviewCell(null);
    setStatus({ key: 'game.placement.status.keyboardMoveStarted' });
    return target;
  };

  const moveKeyboardMove = (deltaX: number, deltaY: number): Coordinate | null => {
    if (!keyboardMove) {
      return null;
    }

    const target = clampCell(field, {
      x: keyboardMove.target.x + deltaX,
      y: keyboardMove.target.y + deltaY,
    });
    setKeyboardMove({ ...keyboardMove, target });
    return target;
  };

  const dropKeyboardMove = () => {
    if (!keyboardMove) {
      return;
    }

    const { info, target } = keyboardMove;
    const result = movePlacedShip(field, info, target, info.orientation);
    const cellLabel = getCellCoordinate(target.x, target.y);

    if (!result.field) {
      setStatus({ key: 'game.placement.status.cannotMoveTo', values: { cell: cellLabel } });
      return;
    }

    setField(result.field);
    setKeyboardMove(null);
    setStatus({ key: 'game.placement.status.movedTo', values: { cell: cellLabel } });
  };

  const clearKeyboardMove = () => {
    setKeyboardMove(null);
  };

  const cancelKeyboardMove = (): Coordinate | null => {
    if (!keyboardMove) {
      return null;
    }

    const { origin } = keyboardMove;
    clearKeyboardMove();
    setStatus({ key: 'game.placement.status.moveCancelled' });
    return origin;
  };

  return {
    keyboardMove,
    isKeyboardMoving: keyboardMove !== null,
    keyboardPreview,
    clearKeyboardMove,
    startKeyboardMove,
    moveKeyboardMove,
    dropKeyboardMove,
    cancelKeyboardMove,
  };
}
