import type { Coordinate, Row } from '@seabattle/game-core';

import { getCellCoordinate } from '@/entities/cell';
import { createField, ORIENTATION, placeShip } from '@seabattle/game-core';
import { renderHook } from '@testing-library/react';
import { act, useState } from 'react';
import { describe, expect, it } from 'vitest';

import type { PlacementStatusMessage } from './placementBoardUtils';

import { toGameOrientation } from './toGameOrientation';
import { useKeyboardMove } from './useKeyboardMove';

function createFieldWithShip(): Row[] {
  const field = createField(5);
  placeShip(field, 1, 3, { x: 1, y: 1, orientation: toGameOrientation(ORIENTATION.HORIZONTAL) });
  placeShip(field, 2, 1, { x: 0, y: 2, orientation: toGameOrientation(ORIENTATION.HORIZONTAL) });
  return field;
}

function useTestKeyboardMove(initialField: Row[]) {
  const [field, setField] = useState(initialField);
  const [selectedShipId, setSelectedShipId] = useState<number | null>(null);
  const [previewCell, setPreviewCell] = useState<Coordinate | null>(null);
  const [statusMessage, setStatusMessage] = useState<PlacementStatusMessage | null>(null);

  const move = useKeyboardMove({
    field,
    setField,
    setSelectedShipId,
    setPreviewCell,
    setStatusMessage,
    isDragging: () => false,
    dragPreview: null,
  });

  return {
    ...move,
    field,
    selectedShipId,
    previewCell,
    statusMessage,
  };
}

describe('useKeyboardMove', () => {
  it('starts moving a placed ship and preserves the grabbed segment', () => {
    const { result } = renderHook(() => useTestKeyboardMove(createFieldWithShip()));

    act(() => {
      const target = result.current.startKeyboardMove(1, 2, 1, 0);
      expect(target).toEqual({ x: 2, y: 2 });
    });

    expect(result.current.isKeyboardMoving).toBe(true);
    expect(result.current.statusMessage).toEqual({
      key: 'game.placement.status.keyboardMoveStarted',
      repeated: false,
    });
    expect(result.current.keyboardPreview?.valid).toBe(true);
  });

  it('does not start moving when there is no ship on the cell', () => {
    const { result } = renderHook(() => useTestKeyboardMove(createFieldWithShip()));

    act(() => {
      const target = result.current.startKeyboardMove(0, 0, 1, 0);
      expect(target).toBeNull();
    });

    expect(result.current.isKeyboardMoving).toBe(false);
  });

  it('moves the grabbed segment with arrow deltas', () => {
    const { result } = renderHook(() => useTestKeyboardMove(createFieldWithShip()));

    act(() => result.current.startKeyboardMove(1, 2, 0, 0));
    act(() => {
      const target = result.current.moveKeyboardMove(0, 1);
      expect(target).toEqual({ x: 1, y: 3 });
    });

    expect(result.current.keyboardPreview?.cells).toContainEqual({ x: 1, y: 3 });
  });

  it('drops the ship at the target cell when the position is valid', () => {
    const { result } = renderHook(() => useTestKeyboardMove(createFieldWithShip()));

    act(() => result.current.startKeyboardMove(1, 2, 1, 0));
    act(() => result.current.dropKeyboardMove());

    expect(result.current.isKeyboardMoving).toBe(false);
    expect(result.current.statusMessage).toEqual({
      key: 'game.placement.status.movedTo',
      values: { cell: getCellCoordinate(2, 2) },
      repeated: false,
    });
    expect(result.current.field[2].cells[1].ship).toBe(1);
    expect(result.current.field[1].cells[1].ship).toBe(-1);
  });

  it('keeps the ship in place when the target position is invalid', () => {
    const { result } = renderHook(() => useTestKeyboardMove(createFieldWithShip()));

    act(() => result.current.startKeyboardMove(1, 2, -1, 2));
    act(() => result.current.dropKeyboardMove());

    expect(result.current.isKeyboardMoving).toBe(true);
    expect(result.current.statusMessage).toEqual({
      key: 'game.placement.status.cannotMoveTo',
      values: { cell: getCellCoordinate(0, 4) },
      repeated: false,
    });
    expect(result.current.field[1].cells[1].ship).toBe(1);
  });

  it('toggles the repeat flag when the same status is announced twice', () => {
    const { result } = renderHook(() => useTestKeyboardMove(createFieldWithShip()));

    act(() => result.current.startKeyboardMove(1, 2, -1, 2));
    act(() => result.current.dropKeyboardMove());
    act(() => result.current.dropKeyboardMove());

    expect(result.current.statusMessage).toEqual({
      key: 'game.placement.status.cannotMoveTo',
      values: { cell: getCellCoordinate(0, 4) },
      repeated: true,
    });
  });

  it('cancels the move and returns the origin cell', () => {
    const { result } = renderHook(() => useTestKeyboardMove(createFieldWithShip()));

    act(() => result.current.startKeyboardMove(1, 2, 1, 0));
    let origin: Coordinate | null = null;
    act(() => {
      origin = result.current.cancelKeyboardMove();
    });

    expect(origin).toEqual({ x: 1, y: 2 });
    expect(result.current.isKeyboardMoving).toBe(false);
    expect(result.current.statusMessage).toEqual({
      key: 'game.placement.status.moveCancelled',
      repeated: false,
    });
  });

  it('ignores move/drop when there is no active keyboard move', () => {
    const { result } = renderHook(() => useTestKeyboardMove(createFieldWithShip()));

    act(() => {
      expect(result.current.moveKeyboardMove(1, 0)).toBeNull();
      result.current.dropKeyboardMove();
      expect(result.current.cancelKeyboardMove()).toBeNull();
    });

    expect(result.current.statusMessage).toBeNull();
  });

  it('does not start when dragging is active', () => {
    const field = createFieldWithShip();
    const { result } = renderHook(() => {
      const [f, setF] = useState(field);
      const [, setSelectedShipId] = useState<number | null>(null);
      const [, setPreviewCell] = useState<Coordinate | null>(null);
      const [statusMessage, setStatusMessage] = useState<PlacementStatusMessage | null>(null);
      const move = useKeyboardMove({
        field: f,
        setField: setF,
        setSelectedShipId,
        setPreviewCell,
        setStatusMessage,
        isDragging: () => true,
        dragPreview: null,
      });
      return { ...move, statusMessage };
    });

    act(() => {
      expect(result.current.startKeyboardMove(1, 2, 1, 0)).toBeNull();
    });
    expect(result.current.isKeyboardMoving).toBe(false);
  });
});
