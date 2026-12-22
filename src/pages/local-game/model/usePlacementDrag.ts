import type { PointerEvent as ReactPointerEvent } from 'react';

import { useRef, useState } from 'react';

import type { DragSession, UsePlacementDragParams } from './placementDragTypes';

import { ORIENTATION } from '@seabattle/game-core';

import { getPlacedShipInfo } from './getPlacedShipInfo';
import { getPlacementPreview } from './getPlacementPreview';
import { movePlacedShip } from './movePlacedShip';
import { capturePointer, DRAG_THRESHOLD_PX, getDropLocation, releasePointerCapture } from './placementDragUtils';
import { useDragClickSuppression } from './useDragClickSuppression';
import { useDragPreview } from './useDragPreview';

export type { PlacementDragAction } from './placementDragTypes';

export function usePlacementDrag({
  boardRef,
  field,
  ships,
  placedShipIds,
  selectedShipId,
  previewCell,
  orientation,
  onDragStart,
  onPreviewChange,
  onDropPlaced,
  onDropDock,
}: UsePlacementDragParams) {
  const sessionRef = useRef<DragSession | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const { applyPreview, clearPreview } = useDragPreview(onPreviewChange);
  const { onClickCapture, suppressNextClick } = useDragClickSuppression();

  const updateDropTarget = (session: DragSession, clientX: number, clientY: number) => {
    const { cell, overField } = getDropLocation(boardRef.current, clientX, clientY);
    session.target = cell;

    if (session.kind === 'placed' && session.placed) {
      if (!cell) {
        session.action = overField ? 'cancel' : 'remove';
        clearPreview();
        return;
      }

      session.action = 'move';
      applyPreview(movePlacedShip(field, session.placed, cell, session.orientation).preview);
      return;
    }

    if (!cell) {
      session.action = 'cancel';
      clearPreview();
      return;
    }

    session.action = 'move';
    applyPreview(
      getPlacementPreview(field, session.size, {
        x: cell.x,
        y: cell.y,
        orientation: session.orientation,
      }),
    );
  };

  const finishSession = (session: DragSession) => {
    if (sessionRef.current === session) {
      sessionRef.current = null;
    }

    releasePointerCapture(session);
    suppressNextClick();
    setIsDragging(false);
    clearPreview();
  };

  const finishActiveSession = (session: DragSession, finalClientX?: number, finalClientY?: number) => {
    if (!session.active) {
      if (sessionRef.current === session) {
        sessionRef.current = null;
      }
      return;
    }

    if (finalClientX !== undefined && finalClientY !== undefined) {
      updateDropTarget(session, finalClientX, finalClientY);
    }

    finishSession(session);

    if (session.kind === 'placed' && session.placed) {
      onDropPlaced(
        session.placed,
        session.action,
        session.action === 'cancel' ? null : session.target,
        session.orientation,
      );
      return;
    }

    onDropDock(session.shipId, session.action === 'move' ? session.target : null, session.orientation);
  };

  const cancelDrag = (): boolean => {
    const session = sessionRef.current;
    if (!session) {
      return false;
    }

    session.action = 'cancel';
    session.target = null;
    finishActiveSession(session);
    return true;
  };

  const startSession = (
    event: ReactPointerEvent<HTMLElement>,
    kind: DragSession['kind'],
    shipId: number,
    size: number,
    orientationValue: DragSession['orientation'],
    placed?: DragSession['placed'],
  ) => {
    sessionRef.current = {
      pointerId: event.pointerId,
      kind,
      startClientX: event.clientX,
      startClientY: event.clientY,
      captureTarget: event.currentTarget,
      active: false,
      placed,
      shipId,
      size,
      orientation: orientationValue,
      action: 'cancel',
      target: null,
    };
  };

  const onCellPointerDown = (event: ReactPointerEvent<HTMLElement>, x: number, y: number) => {
    if (event.button !== 0 || sessionRef.current) {
      return;
    }

    const placed = getPlacedShipInfo(field, x, y);
    if (placed) {
      startSession(event, 'placed', placed.shipId, placed.size, placed.orientation, placed);
      return;
    }

    if (selectedShipId !== null && previewCell !== null) {
      const ship = ships.get(selectedShipId);
      if (ship && !placedShipIds.has(selectedShipId)) {
        const size = ship.getSize();
        const isHorizontal = orientation === ORIENTATION.HORIZONTAL;
        const cells = Array.from({ length: size }, (_, index) =>
          isHorizontal
            ? { x: previewCell.x, y: previewCell.y + index }
            : { x: previewCell.x + index, y: previewCell.y },
        );
        const grabIndex = cells.findIndex((cell) => cell.x === x && cell.y === y);

        if (grabIndex >= 0) {
          startSession(event, 'dock', selectedShipId, size, orientation);
        }
      }
    }
  };

  const onShipPointerDown = (event: ReactPointerEvent<HTMLElement>, shipId: number) => {
    if (event.button !== 0 || sessionRef.current) {
      return;
    }

    const ship = ships.get(shipId);
    if (!ship || placedShipIds.has(shipId)) {
      return;
    }

    startSession(event, 'dock', shipId, ship.getSize(), orientation);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const session = sessionRef.current;
    if (!session || session.pointerId !== event.pointerId) {
      return;
    }

    const deltaX = event.clientX - session.startClientX;
    const deltaY = event.clientY - session.startClientY;

    if (!session.active) {
      if (Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD_PX) {
        return;
      }

      session.active = true;
      capturePointer(session);
      setIsDragging(true);
      onDragStart();
    }

    event.preventDefault();
    updateDropTarget(session, event.clientX, event.clientY);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const session = sessionRef.current;
    if (!session || session.pointerId !== event.pointerId) {
      return;
    }

    if (session.active) {
      event.preventDefault();
    }

    finishActiveSession(session, event.clientX, event.clientY);
  };

  const onPointerCancel = (event: ReactPointerEvent<HTMLElement>) => {
    const session = sessionRef.current;
    if (!session || session.pointerId !== event.pointerId) {
      return;
    }

    cancelDrag();
  };

  const onLostPointerCapture = (event: ReactPointerEvent<HTMLElement>) => {
    const session = sessionRef.current;
    if (!session || session.pointerId !== event.pointerId || !session.active) {
      return;
    }

    cancelDrag();
  };

  return {
    cancelDrag,
    isDragging,
    onCellPointerDown,
    onClickCapture,
    onLostPointerCapture,
    onPointerCancel,
    onPointerMove,
    onPointerUp,
    onShipPointerDown,
  };
}
