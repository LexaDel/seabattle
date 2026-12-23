import type { FC } from 'react';

import { Button } from '@/shared/ui';

import './PlacementActions.scss';

type PlacementActionsProps = {
  isReadyDisabled: boolean;
  onAutoPlace: () => void;
  onClear: () => void;
  onReady: () => void;
};

export const PlacementActions: FC<PlacementActionsProps> = ({ isReadyDisabled, onAutoPlace, onClear, onReady }) => (
  <div className="placement-screen__actions">
    <Button variant="secondary" size="small" onClick={onAutoPlace}>
      Авторасстановка
    </Button>
    <Button variant="secondary" size="small" onClick={onClear}>
      Очистить
    </Button>
    <Button
      size="large"
      onClick={onReady}
      disabled={isReadyDisabled}
      title={isReadyDisabled ? 'Расставьте все корабли' : undefined}
    >
      Начать бой
    </Button>
  </div>
);
