import type { PreparedPlacement } from '@seabattle/game-core';
import type { FC, ReactNode } from 'react';

import { Card, PageHeader } from '@/shared/ui';
import { useRef } from 'react';

import { usePlacementBoard, usePlacementKeyboard } from '../../model';
import { PlacementActions } from '../PlacementActions';
import { PlacementBody } from '../PlacementBody';

import './ShipPlacementEditor.scss';

interface ShipPlacementEditorProps {
  playerInfo: ReactNode;
  onReady: (placement: PreparedPlacement) => void;
}

export const ShipPlacementEditor: FC<ShipPlacementEditorProps> = ({ playerInfo, onReady }) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const board = usePlacementBoard(boardRef);
  const keyboard = usePlacementKeyboard({ board, boardRef });

  const handleClear = () => {
    keyboard.resetLastPlacedCell();
    board.clear();
  };

  const handleAutoPlace = () => {
    keyboard.resetLastPlacedCell();
    board.autoPlace();
  };

  return (
    <div
      className={board.isDragging ? 'placement-screen placement-screen--dragging' : 'placement-screen'}
      onKeyDown={keyboard.handleRootKeyDown}
      onClickCapture={board.onClickCapture}
      onLostPointerCapture={board.onLostPointerCapture}
      onPointerCancel={board.onPointerCancel}
      onPointerMove={board.onPointerMove}
      onPointerUp={board.onPointerUp}
    >
      <PageHeader title="Расстановка кораблей" subtitle="Расставьте корабли на поле" />
      <Card className="placement-screen__panel">
        {playerInfo}
        <PlacementBody
          field={board.field}
          ships={board.ships}
          placedShipIds={board.placedShipIds}
          selectedShipId={board.selectedShipId}
          preview={board.preview ?? undefined}
          statusMessage={board.statusMessage}
          boardRef={boardRef}
          trayRef={keyboard.trayRef}
          onBoardBlur={keyboard.handleBoardBlur}
          onBoardKeyDown={keyboard.handleBoardKeyDown}
          onTrayKeyDown={keyboard.handleTrayKeyDown}
          onSkipLink={keyboard.handleSkipLink}
          onSkipLinkKeyDown={keyboard.handleSkipLinkKeyDown}
          onSelectShip={keyboard.handleSelectShip}
          onCellHover={board.hoverCell}
          onCellClick={keyboard.handleCellClick}
          onCellPointerDown={board.onCellPointerDown}
          onShipPointerDown={board.onShipPointerDown}
        />
        <PlacementActions
          isReadyDisabled={!board.isFleetPlaced}
          onAutoPlace={handleAutoPlace}
          onClear={handleClear}
          onReady={() => onReady({ field: board.field, ships: board.ships })}
        />
      </Card>
    </div>
  );
};
