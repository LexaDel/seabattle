import type { FC } from 'react';

import { Button } from '@/shared/ui';
import { ORIENTATION } from '@seabattle/game-core';

type PlacementActionsProps = {
  orientation: ORIENTATION;
  onAutoPlace: () => void;
  onClear: () => void;
  onToggleOrientation: () => void;
  onReady: () => void;
};

export const PlacementActions: FC<PlacementActionsProps> = ({
  orientation,
  onAutoPlace,
  onClear,
  onToggleOrientation,
  onReady,
}) => (
  <div className="placement-screen__actions">
    <Button variant="secondary" size="small" onClick={onAutoPlace}>
      Авторасстановка
    </Button>
    <Button variant="secondary" size="small" onClick={onClear}>
      Очистить
    </Button>
    <Button variant="secondary" size="small" title="Повернуть выбранный корабль" onClick={onToggleOrientation}>
      Поворот: {orientation === ORIENTATION.HORIZONTAL ? 'горизонтально' : 'вертикально'}
    </Button>
    <Button size="large" onClick={onReady}>
      Начать бой
    </Button>
  </div>
);
