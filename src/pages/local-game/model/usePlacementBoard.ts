import type { IShip, Row } from '@seabattle/game-core';
import type { Coordinate } from '@seabattle/game-core';
import type { RefObject } from 'react';

import { getCellCoordinate } from '@/entities/cell';
import {
  createField,
  createShips,
  fillRandom,
  listOfShip,
  ORIENTATION,
  placeShip,
  SIZE_FIELD,
} from '@seabattle/game-core';
import { useState } from 'react';

import { findFirstValidPlacement } from './findFirstValidPlacement';
import { getPlacedShipInfo } from './getPlacedShipInfo';
import { getPlacementPreview } from './getPlacementPreview';
import { movePlacedShip } from './movePlacedShip';
import {
  cloneField,
  getOrientationLabel,
  getOrientationStatus,
  markShipCells,
  toggleOrientationValue,
} from './placementBoardUtils';
import { removePlacedShip } from './removePlacedShip';
import { rotatePlacedShip } from './rotatePlacedShip';
import { toGameOrientation } from './toGameOrientation';
import { useKeyboardMove } from './useKeyboardMove';
import { usePlacementDrag } from './usePlacementDrag';

function findNextShipCell(nextField: Row[], from: Coordinate): Coordinate | null {
  const cells: Coordinate[] = [];
  for (const row of nextField) {
    for (const cell of row.cells) {
      if (cell.ship !== -1) {
        cells.push({ x: cell.x, y: cell.y });
      }
    }
  }

  if (cells.length === 0) {
    return null;
  }

  const after = cells.find((cell) => cell.x > from.x || (cell.x === from.x && cell.y > from.y));
  return after ?? cells[0];
}

export function usePlacementBoard(boardRef: RefObject<HTMLDivElement | null>) {
  const [field, setField] = useState(() => markShipCells(createField(SIZE_FIELD)));
  const [ships, setShips] = useState<Map<number, IShip>>(() => createShips(listOfShip));
  const [placedShipIds, setPlacedShipIds] = useState<Set<number>>(new Set());
  const [selectedShipId, setSelectedShipId] = useState<number | null>(null);
  const [orientation, setOrientation] = useState<ORIENTATION>(ORIENTATION.HORIZONTAL);
  const [previewCell, setPreviewCell] = useState<Coordinate | null>(null);
  const [dragPreview, setDragPreview] = useState<ReturnType<typeof getPlacementPreview> | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const announce = (message: string) => {
    setStatusMessage((prev) => (prev === message ? `${message}\u00A0` : message));
  };

  const selectedShip = selectedShipId === null ? undefined : ships.get(selectedShipId);

  const {
    keyboardMove,
    keyboardPreview,
    clearKeyboardMove,
    startKeyboardMove,
    moveKeyboardMove,
    dropKeyboardMove,
    cancelKeyboardMove,
  } = useKeyboardMove({
    field,
    setField,
    setSelectedShipId,
    setPreviewCell,
    setStatusMessage,
    isDragging: () => drag.isDragging,
    dragPreview,
  });

  const tapPreview =
    selectedShip && previewCell
      ? getPlacementPreview(field, selectedShip.getSize(), {
          x: previewCell.x,
          y: previewCell.y,
          orientation,
        })
      : null;

  const dropPlacedShip = (
    info: Parameters<typeof movePlacedShip>[1],
    action: 'move' | 'remove' | 'cancel',
    target: Coordinate | null,
    dragOrientation: ORIENTATION,
  ) => {
    if (action === 'cancel') {
      setStatusMessage('Перемещение корабля отменено');
      return;
    }

    if (action === 'remove') {
      setField(removePlacedShip(field, info.shipId));
      setPlacedShipIds((current) => {
        const next = new Set(current);
        next.delete(info.shipId);
        return next;
      });
      announce('Корабль убран с поля');
      return;
    }

    if (!target) {
      return;
    }

    const result = movePlacedShip(field, info, target, dragOrientation);
    const cellLabel = getCellCoordinate(target.x, target.y);

    if (!result.field) {
      announce(`Нельзя переместить корабль в клетку ${cellLabel}`);
      return;
    }

    setField(result.field);
    setStatusMessage(`Корабль перемещён в клетку ${cellLabel}`);
  };

  const dropDockShip = (shipId: number, target: Coordinate | null, dragOrientation: ORIENTATION) => {
    if (!target) {
      setStatusMessage('Размещение корабля отменено');
      return;
    }

    const ship = ships.get(shipId);
    if (!ship) {
      return;
    }

    const nextField = cloneField(field);
    const placed = placeShip(nextField, shipId, ship.getSize(), {
      x: target.x,
      y: target.y,
      orientation: toGameOrientation(dragOrientation),
    });
    const cellLabel = getCellCoordinate(target.x, target.y);

    if (!placed) {
      announce(`Нельзя поставить корабль в клетку ${cellLabel}`);
      return;
    }

    markShipCells(nextField);
    setField(nextField);

    const nextPlaced = new Set(placedShipIds);
    nextPlaced.add(shipId);
    setPlacedShipIds(nextPlaced);
    setSelectedShipId(null);
    setPreviewCell(null);
    const size = ship.getSize();
    const endCell =
      size > 1
        ? dragOrientation === ORIENTATION.HORIZONTAL
          ? { x: target.x, y: target.y + size - 1 }
          : { x: target.x + size - 1, y: target.y }
        : null;
    const placementLabel = endCell ? `${cellLabel}–${getCellCoordinate(endCell.x, endCell.y)}` : cellLabel;
    setStatusMessage(`Корабль поставлен: ${placementLabel}. Стрелки — переместить, Tab — к кораблям.`);
  };

  const drag = usePlacementDrag({
    boardRef,
    field,
    ships,
    placedShipIds,
    selectedShipId,
    previewCell,
    orientation,
    onDragStart: () => {
      clearKeyboardMove();
      setSelectedShipId(null);
      setPreviewCell(null);
    },
    onPreviewChange: setDragPreview,
    onDropPlaced: dropPlacedShip,
    onDropDock: dropDockShip,
  });

  const preview = dragPreview ?? keyboardPreview ?? tapPreview;

  const selectShip = (shipId: number): Coordinate | null => {
    const ship = ships.get(shipId);
    if (!ship || placedShipIds.has(shipId)) {
      return null;
    }

    clearKeyboardMove();

    if (selectedShipId === shipId) {
      const nextOrientation = toggleOrientationValue(orientation);
      setOrientation(nextOrientation);
      setStatusMessage(getOrientationStatus(nextOrientation, ship.getSize()));

      const nextPreviewCell = previewCell ?? findFirstValidPlacement(field, ship.getSize(), nextOrientation);
      if (previewCell === null) {
        setPreviewCell(nextPreviewCell);
      }
      return nextPreviewCell;
    }

    const nextPreviewCell = findFirstValidPlacement(field, ship.getSize(), orientation);
    setSelectedShipId(shipId);
    setPreviewCell(nextPreviewCell);
    setStatusMessage(`Выбран ${ship.getSize()}-палубный корабль`);
    return nextPreviewCell;
  };

  const toggleOrientation = () => {
    clearKeyboardMove();
    const nextOrientation = toggleOrientationValue(orientation);
    setOrientation(nextOrientation);
    setStatusMessage(getOrientationStatus(nextOrientation, selectedShip?.getSize()));

    if (selectedShip && previewCell === null) {
      setPreviewCell(findFirstValidPlacement(field, selectedShip.getSize(), nextOrientation));
    }
  };

  const hoverCell = (x: number, y: number) => {
    if (selectedShip === undefined) {
      return;
    }

    setPreviewCell({ x, y });
  };

  const movePreview = (deltaX: number, deltaY: number): Coordinate | null => {
    if (selectedShip === undefined) {
      return null;
    }

    const current = previewCell ?? findFirstValidPlacement(field, selectedShip.getSize(), orientation);
    if (current === null) {
      return null;
    }

    const columnCount = field[0]?.cells.length ?? 0;
    const next = {
      x: Math.min(Math.max(current.x + deltaX, 0), Math.max(field.length - 1, 0)),
      y: Math.min(Math.max(current.y + deltaY, 0), Math.max(columnCount - 1, 0)),
    };

    setPreviewCell(next);
    return next;
  };

  const removeShipAt = (x: number, y: number): Coordinate | null | false => {
    clearKeyboardMove();
    const cell = field[x]?.cells[y];
    if (!cell || cell.ship === -1) {
      return false;
    }

    const shipId = cell.ship;
    setSelectedShipId(null);
    setPreviewCell(null);
    const nextField = removePlacedShip(field, shipId);
    setField(nextField);
    setPlacedShipIds((current) => {
      const next = new Set(current);
      next.delete(shipId);
      return next;
    });
    announce('Корабль убран с поля');
    return findNextShipCell(nextField, { x, y });
  };

  const clickCell = (x: number, y: number): Coordinate | null => {
    clearKeyboardMove();
    const cell = field[x]?.cells[y];
    const cellLabel = getCellCoordinate(x, y);

    if (cell && cell.ship !== -1) {
      if (selectedShipId !== null && selectedShip) {
        setPreviewCell({ x, y });
        announce(`Нельзя поставить корабль в клетку ${cellLabel}`);
        return null;
      }

      const placedInfo = getPlacedShipInfo(field, x, y);
      const shipSize = ships.get(cell.ship)?.getSize();
      const attemptedOrientation = placedInfo ? toggleOrientationValue(placedInfo.orientation) : orientation;

      setSelectedShipId(null);
      setPreviewCell(null);

      const nextField = rotatePlacedShip(field, x, y);

      if (nextField === null) {
        announce(
          shipSize === 1
            ? `Однопалубный корабль в клетке ${cellLabel} нельзя повернуть`
            : `Нельзя повернуть корабль ${getOrientationLabel(attemptedOrientation)} вокруг клетки ${cellLabel}`,
        );
        return null;
      }

      setField(nextField);
      setStatusMessage(`Корабль повёрнут ${getOrientationLabel(attemptedOrientation)} вокруг клетки ${cellLabel}`);
      return null;
    }

    if (!selectedShip || selectedShipId === null) {
      return null;
    }

    setPreviewCell({ x, y });

    const nextField = cloneField(field);
    const placed = placeShip(nextField, selectedShipId, selectedShip.getSize(), {
      x,
      y,
      orientation: toGameOrientation(orientation),
    });

    if (!placed) {
      announce(`Нельзя поставить корабль в клетку ${cellLabel}`);
      return null;
    }

    markShipCells(nextField);
    setField(nextField);

    const nextPlaced = new Set(placedShipIds);
    nextPlaced.add(selectedShipId);
    setPlacedShipIds(nextPlaced);
    setSelectedShipId(null);
    setPreviewCell(null);
    const size = selectedShip.getSize();
    const endCell =
      size > 1 ? (orientation === ORIENTATION.HORIZONTAL ? { x, y: y + size - 1 } : { x: x + size - 1, y }) : null;
    const placementLabel = endCell ? `${cellLabel}–${getCellCoordinate(endCell.x, endCell.y)}` : cellLabel;
    setStatusMessage(`Корабль поставлен: ${placementLabel}. Стрелки — переместить, Tab — к кораблям.`);
    return { x, y };
  };

  const cancelSelection = (): Coordinate | null => {
    if (drag.cancelDrag()) {
      return null;
    }

    const keyboardOrigin = cancelKeyboardMove();
    if (keyboardOrigin) {
      return keyboardOrigin;
    }

    if (selectedShipId === null) {
      return null;
    }

    setSelectedShipId(null);
    setPreviewCell(null);
    setStatusMessage('Выбор корабля отменён');
    return null;
  };

  const autoPlace = () => {
    clearKeyboardMove();
    const nextField = createField(SIZE_FIELD);
    const nextShips = createShips(listOfShip);
    fillRandom(nextField, nextShips);
    markShipCells(nextField);
    setField(nextField);
    setShips(nextShips);
    setPlacedShipIds(new Set(nextShips.keys()));
    setSelectedShipId(null);
    setPreviewCell(null);
    setStatusMessage('Корабли расставлены случайно');
  };

  const clear = () => {
    clearKeyboardMove();
    setField(createField(SIZE_FIELD));
    setShips(createShips(listOfShip));
    setPlacedShipIds(new Set());
    setSelectedShipId(null);
    setPreviewCell(null);
    setStatusMessage('Расстановка очищена');
  };

  return {
    autoPlace,
    cancelKeyboardMove,
    cancelSelection,
    clear,
    clickCell,
    dropKeyboardMove,
    field,
    hoverCell,
    isDragging: drag.isDragging,
    isFleetPlaced: placedShipIds.size === ships.size,
    isKeyboardMoving: keyboardMove !== null,
    moveKeyboardMove,
    movePreview,
    onCellPointerDown: drag.onCellPointerDown,
    onClickCapture: drag.onClickCapture,
    onLostPointerCapture: drag.onLostPointerCapture,
    onPointerCancel: drag.onPointerCancel,
    onPointerMove: drag.onPointerMove,
    onPointerUp: drag.onPointerUp,
    onShipPointerDown: drag.onShipPointerDown,
    orientation,
    placedShipIds,
    preview,
    previewCell,
    removeShipAt,
    selectedShipId,
    selectShip,
    ships,
    startKeyboardMove,
    statusMessage,
    toggleOrientation,
  };
}
