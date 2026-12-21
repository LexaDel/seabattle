import type { FC } from 'react';

import { Button, Card, PageHeader } from '@/shared/ui';

import './PlacementScreen.scss';

interface PlacementScreenProps {
  onReady: () => void;
}

export const PlacementScreen: FC<PlacementScreenProps> = ({ onReady }) => {
  return (
    <div className="placement-screen">
      <PageHeader title="Расстановка кораблей" subtitle="Перетащите корабль на поле" />
      <Card className="placement-screen__panel">
        <div className="placement-screen__body">
          <div className="placement-screen__board" aria-hidden="true" />
          <div className="placement-screen__tray" aria-hidden="true" />
        </div>
        <div className="placement-screen__actions">
          <Button variant="secondary" size="small" disabled>
            Авторасстановка
          </Button>
          <Button variant="secondary" size="small" disabled>
            Очистить
          </Button>
          <Button size="large" onClick={onReady}>
            Начать бой
          </Button>
        </div>
      </Card>
    </div>
  );
};
