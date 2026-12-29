import type { IShip, Row } from '@seabattle/game-core';
import type { MouseEvent as ReactMouseEvent } from 'react';
import type { FocusEvent as ReactFocusEvent } from 'react';
import type { FC, KeyboardEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';

import { Field } from '@/entities/field';
import { useTranslation } from '@/shared/i18n';
import { VisuallyHidden } from '@/shared/ui';

import type { PlacementPreview } from '../../model';
import type { PlacementStatusMessage } from '../../model/placementBoardUtils';

import { Instruction } from '../Instruction';
import { Tray } from '../Tray';

import './PlacementBody.scss';

type PlacementBodyProps = {
  field: Row[];
  ships: Map<number, IShip>;
  placedShipIds: Set<number>;
  selectedShipId: number | null;
  preview?: PlacementPreview;
  statusMessage: PlacementStatusMessage | null;
  boardRef: RefObject<HTMLDivElement | null>;
  trayRef: RefObject<HTMLDivElement | null>;
  onBoardBlur: (event: ReactFocusEvent<HTMLDivElement>) => void;
  onBoardKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onTrayKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onSkipLink: () => void;
  onSkipLinkKeyDown: (event: KeyboardEvent<HTMLAnchorElement>) => void;
  onSelectShip: (shipId: number) => void;
  onCellHover: (x: number, y: number) => void;
  onCellClick: (x: number, y: number) => void;
  onCellPointerDown: (event: ReactPointerEvent<HTMLElement>, x: number, y: number) => void;
  onShipPointerDown: (event: ReactPointerEvent<HTMLElement>, shipId: number) => void;
};

export const PlacementBody: FC<PlacementBodyProps> = ({
  field,
  ships,
  placedShipIds,
  selectedShipId,
  preview,
  statusMessage,
  boardRef,
  trayRef,
  onBoardBlur,
  onBoardKeyDown,
  onTrayKeyDown,
  onSkipLink,
  onSkipLinkKeyDown,
  onSelectShip,
  onCellHover,
  onCellClick,
  onCellPointerDown,
  onShipPointerDown,
}) => {
  const t = useTranslation();

  const handleSkipToTray = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    onSkipLink();
  };

  return (
    <div className="placement-screen__body">
      <a
        className="placement-screen__skip-link"
        href="#placement-tray"
        onClick={handleSkipToTray}
        onKeyDown={onSkipLinkKeyDown}
      >
        {t('game.placement.skipToTray')}
      </a>
      <div
        className="board placement-screen__board"
        ref={boardRef}
        role="application"
        aria-label={t('game.placement.boardAria')}
        aria-describedby="placement-hint"
        onBlur={onBoardBlur}
        onKeyDown={onBoardKeyDown}
      >
        <Field
          field={field}
          showShips
          preview={preview}
          onCellHover={onCellHover}
          onCellClick={onCellClick}
          onCellPointerDown={onCellPointerDown}
        />
      </div>

      <div
        className="placement-screen__tray"
        id="placement-tray"
        ref={trayRef}
        tabIndex={-1}
        aria-label={t('game.placement.trayAria')}
        onKeyDown={onTrayKeyDown}
      >
        <Instruction />
        <Tray
          ships={ships}
          placedShipIds={placedShipIds}
          selectedShipId={selectedShipId}
          onSelectShip={onSelectShip}
          onShipPointerDown={onShipPointerDown}
        />
      </div>
      <VisuallyHidden as="p" role="status" aria-live="polite" aria-atomic="true">
        {statusMessage === null
          ? null
          : `${t(statusMessage.key, statusMessage.values)}${statusMessage.repeated === true ? '\u00A0' : ''}`}
      </VisuallyHidden>
    </div>
  );
};
