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
  handleSkipLink: () => void;
  handleSkipLinkKeyDown: (event: KeyboardEvent<HTMLAnchorElement>) => void;
  handleBoardKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  handleBoardBlur: (event: ReactFocusEvent<HTMLDivElement>) => void;
}

export function usePlacementKeyboard({ board, boardRef }: UsePlacementKeyboardParams): UsePlacementKeyboardResult {
  const trayRef = useRef<HTMLDivElement>(null);
  const lastPlacedCellRef = useRef<Coordinate | null>(null);
  const skipLinkOriginRef = useRef<Coordinate | null>(null);
  const skipLinkDismissedShipIdRef = useRef<number | null>(null);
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

    const firstShip = tray.querySelector<HTMLButtonElement>('button[aria-pressed]:not(:disabled)');
    (firstShip ?? tray).focus();
  };

  const focusSkipLink = (origin: Coordinate) => {
    skipLinkOriginRef.current = origin;
    const skipLink = boardRef.current?.parentElement?.querySelector<HTMLAnchorElement>('.placement-screen__skip-link');
    skipLink?.focus();
  };

  const getNextBoardCell = (cell: Coordinate): Coordinate | null => {
    const maxX = board.field.length - 1;
    const maxY = (board.field[0]?.cells.length ?? 1) - 1;
    if (cell.x === maxX && cell.y === maxY) {
      return null;
    }
    const nextY = cell.y + 1 > maxY ? 0 : cell.y + 1;
    const nextX = cell.y + 1 > maxY ? cell.x + 1 : cell.x;
    return { x: nextX, y: nextY };
  };

  const handleSkipLink = () => {
    skipLinkOriginRef.current = null;
    skipLinkDismissedShipIdRef.current = null;
    focusTray();
  };

  const handleSkipLinkKeyDown = (event: KeyboardEvent<HTMLAnchorElement>) => {
    if (event.key !== 'Tab') {
      return;
    }

    const origin = skipLinkOriginRef.current;
    skipLinkOriginRef.current = null;

    if (event.shiftKey) {
      if (origin) {
        event.preventDefault();
        focusBoardCell(origin);
      }
      return;
    }

    event.preventDefault();
    if (!origin) {
      focusBoardCell({ x: 0, y: 0 });
      return;
    }

    const next = getNextBoardCell(origin);
    if (next) {
      focusBoardCell(next);
    } else {
      focusTray();
    }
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

    if ((event.key === 'Delete' || event.key === 'Backspace') && board.selectedShipId === null) {
      const cell = getEventCell(event.target);
      if (cell) {
        const removed = board.removeShipAt(cell.x, cell.y);
        if (removed !== false) {
          event.preventDefault();
          if (removed) {
            focusBoardCell(removed);
          }
        }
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
        const cellData = board.field[cell.x]?.cells[cell.y];
        if (cellData && cellData.ship !== -1) {
          if (skipLinkDismissedShipIdRef.current === cellData.ship) {
            const next = getNextBoardCell(cell);
            if (next) {
              focusBoardCell(next);
            } else {
              focusTray();
            }
          } else {
            skipLinkDismissedShipIdRef.current = cellData.ship;
            focusSkipLink(cell);
          }
        } else {
          skipLinkDismissedShipIdRef.current = null;
          const next = getNextBoardCell(cell);
          if (next) {
            focusBoardCell(next);
          } else {
            focusTray();
          }
        }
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
      return;
    }

    const maxX = board.field.length - 1;
    const maxY = (board.field[0]?.cells.length ?? 1) - 1;
    focusBoardCell({
      x: Math.min(Math.max(cell.x + move[0], 0), maxX),
      y: Math.min(Math.max(cell.y + move[1], 0), maxY),
    });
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
    handleSkipLink,
    handleSkipLinkKeyDown,
    handleBoardKeyDown,
    handleBoardBlur,
  };
}
