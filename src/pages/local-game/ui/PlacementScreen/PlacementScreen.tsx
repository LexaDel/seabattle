import type { FC } from 'react';

import { Button, Card, Input, PageHeader } from '@/shared/ui';

import './PlacementScreen.scss';

interface PlacementScreenProps {
  players: string[];
  onPlayersChange: (players: string[]) => void;
  onReady: () => void;
}

export const PlacementScreen: FC<PlacementScreenProps> = ({ players, onPlayersChange, onReady }) => {
  const handleNameChange = (index: number, value: string) => {
    const nextPlayers = [...players];
    nextPlayers[index] = value;
    onPlayersChange(nextPlayers);
  };

  return (
    <div className="placement-screen">
      <PageHeader title="Расстановка кораблей" subtitle="Расставьте корабли на поле" />
      <Card className="placement-screen__panel">
        <div className="placement-screen__names">
          {players.map((name, index) => (
            <Input
              key={index}
              label={players.length > 1 ? `Игрок ${index + 1}` : 'Имя игрока'}
              value={name}
              onChange={(event) => handleNameChange(index, event.target.value)}
              maxLength={24}
              autoComplete="off"
            />
          ))}
        </div>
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
