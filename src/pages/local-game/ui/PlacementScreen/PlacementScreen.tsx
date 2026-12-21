import type { FC } from 'react';

import { Field } from '@/entities/field';
import { getShipDisplayName, ShipRow } from '@/entities/ship';
import { Button, Card, Input, PageHeader, Typography } from '@/shared/ui';
import { createField, ORIENTATION, SIZE_FIELD } from '@seabattle/game-core';
import { useState } from 'react';

import { STANDARD_PLACEMENT_FLEET } from '../../model';

import './PlacementScreen.scss';

interface PlacementScreenProps {
  players: string[];
  onPlayersChange: (players: string[]) => void;
  onReady: () => void;
}

export const PlacementScreen: FC<PlacementScreenProps> = ({ players, onPlayersChange, onReady }) => {
  const [field] = useState(() => createField(SIZE_FIELD));
  const [orientation, setOrientation] = useState<ORIENTATION>(ORIENTATION.HORIZONTAL);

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
          <div className="placement-screen__board">
            <Field field={field} />
          </div>

          <div className="placement-screen__tray" aria-label="Корабли для расстановки">
            <Typography as="h3" variant="body" weight="semibold" className="placement-screen__tray-title">
              Корабли
            </Typography>
            <div className="placement-screen__tray-list">
              {STANDARD_PLACEMENT_FLEET.map((group) => (
                <ShipRow
                  key={group.size}
                  name={getShipDisplayName(group.size)}
                  size={group.size}
                  count={group.count}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="placement-screen__actions">
          <Button variant="secondary" size="small" disabled>
            Авторасстановка
          </Button>
          <Button variant="secondary" size="small" disabled>
            Очистить
          </Button>
          <Button
            variant="secondary"
            size="small"
            onClick={() =>
              setOrientation((current) =>
                current === ORIENTATION.HORIZONTAL ? ORIENTATION.VERTICAL : ORIENTATION.HORIZONTAL,
              )
            }
          >
            Поворот: {orientation === ORIENTATION.HORIZONTAL ? 'горизонтально' : 'вертикально'}
          </Button>
          <Button size="large" onClick={onReady}>
            Начать бой
          </Button>
        </div>
      </Card>
    </div>
  );
};
