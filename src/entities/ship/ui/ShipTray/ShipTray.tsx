import type { PlayerFleetView, PlayerShipView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { Typography } from '@/shared/ui';
import clsx from 'clsx';

import './ShipTray.scss';

export type ShipStatus = 'alive' | 'sunk';

const SHIP_NAMES: Record<number, string> = {
  1: '1-палубный',
  2: '2-палубный',
  3: '3-палубный',
  4: '4-палубный',
};

const STATUS_LABELS: Record<ShipStatus, string> = {
  alive: 'На плаву',
  sunk: 'Потоплен',
};

const STATUS_ORDER: ShipStatus[] = ['alive', 'sunk'];

export function getShipStatus(ship: PlayerShipView): ShipStatus {
  return ship.sunk ? 'sunk' : 'alive';
}

export function getShipDisplayName(size: number): string {
  return SHIP_NAMES[size] ?? `${size}-палубный`;
}

function getShipsWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) {
    return 'корабль';
  }

  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return 'корабля';
  }

  return 'кораблей';
}

interface ShipGroup {
  size: number;
  ships: PlayerShipView[];
  counts: Record<ShipStatus, number>;
}

function groupShips(ships: PlayerShipView[]): ShipGroup[] {
  const groups = new Map<number, PlayerShipView[]>();

  for (const ship of ships) {
    const group = groups.get(ship.size);

    if (group) {
      group.push(ship);
    } else {
      groups.set(ship.size, [ship]);
    }
  }

  return Array.from(groups.entries())
    .toSorted(([sizeA], [sizeB]) => sizeB - sizeA)
    .map(([size, groupedShips]) => {
      const counts: Record<ShipStatus, number> = { alive: 0, sunk: 0 };

      for (const ship of groupedShips) {
        counts[getShipStatus(ship)]++;
      }

      return { size, ships: groupedShips, counts };
    });
}

function getGroupStatus(group: ShipGroup): ShipStatus | 'mixed' {
  const total = group.ships.length;

  if (group.counts.alive === total) {
    return 'alive';
  }

  if (group.counts.sunk === total) {
    return 'sunk';
  }

  return 'mixed';
}

function getGroupAriaLabel(group: ShipGroup): string {
  const name = getShipDisplayName(group.size);
  const total = group.ships.length;
  const shipsLabel = `${total} ${getShipsWord(total)}`;
  const statuses = STATUS_ORDER.filter((status) => group.counts[status] > 0);

  if (statuses.length === 1) {
    return `${name}: ${shipsLabel}, ${STATUS_LABELS[statuses[0]].toLowerCase()}`;
  }

  const parts = STATUS_ORDER.filter((status) => group.counts[status] > 0).map(
    (status) => `${STATUS_LABELS[status].toLowerCase()}: ${group.counts[status]}`,
  );

  return `${name}: ${shipsLabel}, ${parts.join(', ')}`;
}

function getStatusParts(group: ShipGroup): Array<{ status: ShipStatus; label: string }> {
  return STATUS_ORDER.filter((status) => group.counts[status] > 0).map((status) => ({
    status,
    label: STATUS_LABELS[status],
  }));
}

interface ShipTrayProps {
  fleet: PlayerFleetView;
  className?: string;
  ariaLabel?: string;
}

export const ShipTray: FC<ShipTrayProps> = ({ fleet, className, ariaLabel = 'Корабли игрока' }) => {
  const groups = groupShips(fleet.ships);
  const knownCount = fleet.ships.length;
  const hiddenCount = Math.max(0, fleet.total - knownCount);
  const isEmpty = knownCount === 0 && hiddenCount === 0;

  return (
    <div className={clsx('ship-tray', className)}>
      <div className="ship-tray__summary">
        <Typography as="span" variant="small" weight="semibold" color="inherit">
          Корабли
        </Typography>
        <Typography as="span" variant="caption" color="inherit" className="ship-tray__remaining">
          {`На плаву: ${fleet.remaining} из ${fleet.total}`}
        </Typography>
      </div>
      {isEmpty ? (
        <Typography as="p" variant="small" color="inherit" className="ship-tray__empty">
          Кораблей нет
        </Typography>
      ) : (
        <ul className="ship-tray__items" aria-label={ariaLabel}>
          {groups.map((group) => {
            const status = getGroupStatus(group);
            const parts = getStatusParts(group);
            const name = getShipDisplayName(group.size);

            return (
              <li
                key={group.size}
                className={clsx('ship-tray__item', `ship-tray__item--${status}`)}
                aria-label={getGroupAriaLabel(group)}
              >
                <Typography as="span" variant="mono" color="muted" className="ship-tray__count">
                  {`${group.ships.length} ×`}
                </Typography>
                <span className="ship-tray__body">
                  <Typography as="span" variant="small" color="inherit" className="ship-tray__name">
                    {name}
                  </Typography>
                  <Typography as="span" variant="caption" color="inherit" className="ship-tray__status">
                    {parts.map((part, index) => (
                      <span key={part.status} className="ship-tray__status-part">
                        {index > 0 && <span className="ship-tray__separator">·</span>}
                        <span className={`ship-tray__status-text ship-tray__status-text--${part.status}`}>
                          {parts.length === 1 ? part.label : `${part.label}: ${group.counts[part.status]}`}
                        </span>
                      </span>
                    ))}
                  </Typography>
                </span>
                <span className="ship-tray__decks" aria-hidden="true">
                  {Array.from({ length: group.size }, (_, index) => (
                    <span
                      key={index}
                      className={clsx(
                        'ship-tray__deck',
                        status === 'sunk' ? 'ship-tray__deck--lost' : 'ship-tray__deck--alive',
                      )}
                    />
                  ))}
                </span>
              </li>
            );
          })}
          {hiddenCount > 0 && (
            <li
              className="ship-tray__item ship-tray__item--hidden"
              aria-label={`Неизвестные корабли соперника: ${hiddenCount} на плаву`}
            >
              <Typography as="span" variant="mono" color="muted" className="ship-tray__count">
                {`${hiddenCount} ×`}
              </Typography>
              <span className="ship-tray__body">
                <Typography as="span" variant="small" color="inherit" className="ship-tray__name">
                  Корабли соперника
                </Typography>
                <Typography as="span" variant="caption" color="inherit" className="ship-tray__status">
                  <span className="ship-tray__status-text ship-tray__status-text--hidden">На плаву</span>
                </Typography>
              </span>
              <span className="ship-tray__decks" aria-hidden="true">
                <span className="ship-tray__deck ship-tray__deck--unknown">?</span>
              </span>
            </li>
          )}
        </ul>
      )}
    </div>
  );
};
