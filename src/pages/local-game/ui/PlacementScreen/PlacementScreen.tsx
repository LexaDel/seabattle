import type { PreparedPlacement } from '@seabattle/game-core';
import type { FC } from 'react';

import { Card, PageHeader } from '@/shared/ui';
import { useRef } from 'react';

import { usePlacementBoard, usePlacementKeyboard } from '../../model';
import { PlacementActions } from './PlacementActions';
import { PlacementBody } from './PlacementBody';
import { PlacementPanel } from './PlacementPanel';

import './PlacementScreen.scss';

interface PlacementScreenProps {
  players: string[];
  onPlayersChange: (players: string[]) => void;
  onReady: (placement: PreparedPlacement) => void;
}

export const PlacementScreen: FC<PlacementScreenProps> = ({ players, onPlayersChange, onReady }) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const board = usePlacementBoard(boardRef);
  const keyboard = usePlacementKeyboard({ board, boardRef });

  const handleNameChange = (index: number, value: string) => {
    const nextPlayers = [...players];
    nextPlayers[index] = value;
    onPlayersChange(nextPlayers);
  };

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
        <PlacementPanel players={players} onNameChange={handleNameChange} />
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
          orientation={board.orientation}
          isReadyDisabled={!board.isFleetPlaced}
          onAutoPlace={handleAutoPlace}
          onClear={handleClear}
          onToggleOrientation={board.toggleOrientation}
          onReady={() => onReady({ field: board.field, ships: board.ships })}
        />
      </Card>
    </div>
  );
};
