import type { Coordinate } from '@seabattle/game-core';
import type { FocusEvent as ReactFocusEvent, KeyboardEvent, RefObject } from 'react';

import { useRef } from 'react';

import type { usePlacementBoard } from './usePlacementBoard';

import { ARROW_MOVES, getEventCell, isCommitKey } from './placementKeyboardUtils';

export type PlacementBoardApi = ReturnType<typeof usePlacementBoard>;

interface UsePlacementKeyboardParams {
  board: PlacementBoardApi;
  boardRef: RefObject<HTMLDivElement | null>;
}

interface UsePlacementKeyboardResult {
  trayRef: RefObject<HTMLDivElement | null>;
  focusBoardCell: (cell: Coordinate) => void;
  focusTray: () => void;
  resetLastPlacedCell: () => void;
  handleRootKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  handleSelectShip: (shipId: number) => void;
  handleCellClick: (x: number, y: number) => void;
  handleTrayKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  handleBoardKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  handleBoardBlur: (event: ReactFocusEvent<HTMLDivElement>) => void;
}

export function usePlacementKeyboard({ board, boardRef }: UsePlacementKeyboardParams): UsePlacementKeyboardResult {
  const trayRef = useRef<HTMLDivElement>(null);
  const lastPlacedCellRef = useRef<Coordinate | null>(null);
  const isMovingFocusRef = useRef(false);

  const focusBoardCell = (cell: Coordinate) => {
    const nextCell = boardRef.current?.querySelector<HTMLElement>(`[data-cell-x="${cell.x}"][data-cell-y="${cell.y}"]`);
    if (!nextCell) {
      return;
    }

    isMovingFocusRef.current = true;
    nextCell.focus();
    isMovingFocusRef.current = false;
  };

  const focusTray = () => {
    const tray = trayRef.current;
    if (!tray) {
      return;
    }

    const firstShip = tray.querySelector<HTMLButtonElement>('button:not(:disabled)');
    (firstShip ?? tray).focus();
  };

  const handleRootKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape') {
      return;
    }

    const focusCell = board.cancelSelection();
    if (focusCell) {
      event.preventDefault();
      focusBoardCell(focusCell);
    }
  };

  const handleSelectShip = (shipId: number) => {
    const previewCell = board.selectShip(shipId);
    focusBoardCell(previewCell ?? { x: 0, y: 0 });
  };

  const handleCellClick = (x: number, y: number) => {
    const placedCell = board.clickCell(x, y);
    if (placedCell) {
      lastPlacedCellRef.current = placedCell;
    }
  };

  const resetLastPlacedCell = () => {
    lastPlacedCellRef.current = null;
  };

  const handleTrayKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab' || !event.shiftKey) {
      return;
    }

    const lastCell = lastPlacedCellRef.current;
    if (!lastCell) {
      return;
    }

    event.preventDefault();
    focusBoardCell(lastCell);
  };

  const handleBoardKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = ARROW_MOVES[event.key];

    if (board.isKeyboardMoving) {
      if (isCommitKey(event.key)) {
        event.preventDefault();
        board.dropKeyboardMove();
        return;
      }

      if (!move) {
        return;
      }

      event.preventDefault();
      const next = board.moveKeyboardMove(move[0], move[1]);
      if (next !== null) {
        focusBoardCell(next);
      }
      return;
    }

    if (board.selectedShipId !== null && isCommitKey(event.key)) {
      const cell = getEventCell(event.target);
      if (cell) {
        event.preventDefault();
        handleCellClick(cell.x, cell.y);
      }
      return;
    }

    if (event.key === 'Tab' && !event.shiftKey) {
      const cell = getEventCell(event.target);
      if (cell) {
        event.preventDefault();
        focusTray();
      }
      return;
    }

    if (!move) {
      return;
    }

    if (board.selectedShipId !== null) {
      event.preventDefault();
      const next = board.movePreview(move[0], move[1]);
      if (next !== null) {
        focusBoardCell(next);
      }
      return;
    }

    const cell = getEventCell(event.target);
    if (!cell) {
      return;
    }

    event.preventDefault();
    const next = board.startKeyboardMove(cell.x, cell.y, move[0], move[1]);
    if (next !== null) {
      focusBoardCell(next);
    }
  };

  const handleBoardBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
    if (isMovingFocusRef.current) {
      return;
    }

    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof Node && boardRef.current?.contains(nextTarget)) {
      return;
    }

    board.cancelKeyboardMove();
  };

  return {
    trayRef,
    focusBoardCell,
    focusTray,
    resetLastPlacedCell,
    handleRootKeyDown,
    handleSelectShip,
    handleCellClick,
    handleTrayKeyDown,
    handleBoardKeyDown,
    handleBoardBlur,
  };
}
