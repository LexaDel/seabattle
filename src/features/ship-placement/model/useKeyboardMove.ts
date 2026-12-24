import type { Coordinate, Row } from '@seabattle/game-core';
import type { Dispatch, SetStateAction } from 'react';

import { getCellCoordinate } from '@/entities/cell';
import { useTranslation } from '@/shared/i18n';
import { useState } from 'react';

import type { PlacedShipInfo } from './getPlacedShipInfo';
import type { PlacementPreview } from './getPlacementPreview';

import { getPlacedShipInfo } from './getPlacedShipInfo';
import { movePlacedShip } from './movePlacedShip';
import { clampCell } from './placementBoardUtils';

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
  setStatusMessage: Dispatch<SetStateAction<string>>;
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
  const t = useTranslation();
  const [keyboardMove, setKeyboardMove] = useState<KeyboardMoveState | null>(null);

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
    setStatusMessage(t('game.placement.status.keyboardMoveStarted'));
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
      const message = t('game.placement.status.cannotMoveTo', { cell: cellLabel });
      setStatusMessage((prev) => (prev === message ? `${message}\u00A0` : message));
      return;
    }

    setField(result.field);
    setKeyboardMove(null);
    setStatusMessage(t('game.placement.status.movedTo', { cell: cellLabel }));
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
    setStatusMessage(t('game.placement.status.moveCancelled'));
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
