import type { MessageKey } from '@/shared/i18n';
import type { PreparedPlacement } from '@seabattle/game-core';
import type { FC, ReactNode } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Alert, Card, PageHeader, Typography } from '@/shared/ui';
import { useRef } from 'react';

import { usePlacementBoard, usePlacementKeyboard } from '../../model';
import { PlacementActions } from '../PlacementActions';
import { PlacementBody } from '../PlacementBody';

import './ShipPlacementEditor.scss';

interface ShipPlacementEditorProps {
  playerInfo: ReactNode;
  timer?: ReactNode;
  confirmLabel?: string;
  confirmPendingLabel?: string;
  confirmDisabled?: boolean;
  confirmDisabledReason?: MessageKey | null;
  confirmError?: MessageKey | null;
  confirmPending?: boolean;
  onReady: (placement: PreparedPlacement) => void;
}

export const ShipPlacementEditor: FC<ShipPlacementEditorProps> = ({
  playerInfo,
  timer,
  confirmLabel,
  confirmPendingLabel,
  confirmDisabled = false,
  confirmDisabledReason,
  confirmError,
  confirmPending = false,
  onReady,
}) => {
  const t = useTranslation();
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

  const handleConfirm = () => {
    onReady({ field: board.field, ships: board.ships });
  };

  const isFleetIncomplete = !board.isFleetPlaced;
  const isConfirmDisabled = isFleetIncomplete || confirmDisabled;
  const resolvedConfirmLabel = confirmLabel ?? t('game.placement.confirm');
  const resolvedConfirmPendingLabel = confirmPendingLabel ?? t('game.placement.confirmPending');
  const confirmDisabledTitle = isFleetIncomplete
    ? t('game.placement.confirmDisabledFleet')
    : confirmDisabledReason === null || confirmDisabledReason === undefined
      ? undefined
      : t(confirmDisabledReason);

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
      <PageHeader title={t('game.placement.title')} subtitle={t('game.placement.subtitle')} />
      <Card className="placement-screen__panel">
        {playerInfo}
        {timer !== undefined && <div className="placement-screen__timer">{timer}</div>}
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
        {confirmDisabledReason ? (
          <Typography variant="small" color="secondary" role="status">
            {t(confirmDisabledReason)}
          </Typography>
        ) : null}
        <PlacementActions
          confirmLabel={resolvedConfirmLabel}
          confirmPendingLabel={resolvedConfirmPendingLabel}
          confirmDisabledTitle={confirmDisabledTitle}
          isConfirmDisabled={isConfirmDisabled}
          isConfirmPending={confirmPending}
          onAutoPlace={handleAutoPlace}
          onClear={handleClear}
          onConfirm={handleConfirm}
        />
        {confirmError ? (
          <Alert variant="error" className="placement-screen__error">
            {t(confirmError)}
          </Alert>
        ) : null}
      </Card>
    </div>
  );
};
