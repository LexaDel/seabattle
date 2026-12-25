import type { MessageKey } from '@/shared/i18n';
import type { PlayerFleetView, PlayerShipView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Typography } from '@/shared/ui';
import clsx from 'clsx';

import './ShipTray.scss';

export type ShipStatus = 'alive' | 'sunk';

const STATUS_ORDER: ShipStatus[] = ['alive', 'sunk'];

const SHIP_NAME_KEYS: Record<number, MessageKey> = {
  1: 'game.ships.name1',
  2: 'game.ships.name2',
  3: 'game.ships.name3',
  4: 'game.ships.name4',
};

export function getShipStatus(ship: PlayerShipView): ShipStatus {
  return ship.sunk ? 'sunk' : 'alive';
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

interface ShipTrayProps {
  fleet: PlayerFleetView;
  className?: string;
  ariaLabel?: string;
}

export const ShipTray: FC<ShipTrayProps> = ({ fleet, className, ariaLabel }) => {
  const t = useTranslation();
  const groups = groupShips(fleet.ships);
  const knownCount = fleet.ships.length;
  const hiddenCount = Math.max(0, fleet.total - knownCount);
  const isEmpty = knownCount === 0 && hiddenCount === 0;

  const getShipName = (size: number): string => {
    const key = SHIP_NAME_KEYS[size];
    if (key !== undefined) {
      return t(key);
    }
    return t('game.ships.nameN', { size });
  };

  const statusLabel = (status: ShipStatus): string => t(status === 'alive' ? 'game.ships.alive' : 'game.ships.sunk');

  const getStatusDetail = (status: ShipStatus, count: number): string =>
    t(status === 'alive' ? 'game.ships.statusDetail.alive' : 'game.ships.statusDetail.sunk', { count });

  const getGroupAriaLabel = (group: ShipGroup): string => {
    const name = getShipName(group.size);
    const total = group.ships.length;
    const countWord = t('game.ships.countWord', { count: total });
    const statuses = STATUS_ORDER.filter((status) => group.counts[status] > 0);

    if (statuses.length === 1 && statuses[0] !== undefined) {
      return t('game.ships.groupAria', {
        name,
        count: total,
        countWord,
        status: statuses[0],
      });
    }

    return t('game.ships.groupAriaMixed', {
      name,
      count: total,
      countWord,
      alive: group.counts.alive,
      sunk: group.counts.sunk,
    });
  };

  const getStatusParts = (group: ShipGroup): Array<{ status: ShipStatus; label: string }> => {
    return STATUS_ORDER.filter((status) => group.counts[status] > 0).map((status) => ({
      status,
      label: statusLabel(status),
    }));
  };

  return (
    <div className={clsx('ship-tray', className)}>
      <div className="ship-tray__summary">
        <Typography as="span" variant="small" weight="semibold" color="inherit">
          {t('game.ships.title')}
        </Typography>
        <Typography as="span" variant="caption" color="inherit" className="ship-tray__remaining">
          {t('game.ships.remaining', { remaining: fleet.remaining, total: fleet.total })}
        </Typography>
      </div>
      {isEmpty ? (
        <Typography as="p" variant="small" color="inherit" className="ship-tray__empty">
          {t('game.ships.none')}
        </Typography>
      ) : (
        <ul className="ship-tray__items" aria-label={ariaLabel ?? t('game.ships.aria')}>
          {groups.map((group) => {
            const status = getGroupStatus(group);
            const parts = getStatusParts(group);
            const name = getShipName(group.size);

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
                          {parts.length === 1 ? part.label : getStatusDetail(part.status, group.counts[part.status])}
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
              aria-label={t('game.ships.hiddenAria', { count: hiddenCount })}
            >
              <Typography as="span" variant="mono" color="muted" className="ship-tray__count">
                {`${hiddenCount} ×`}
              </Typography>
              <span className="ship-tray__body">
                <Typography as="span" variant="small" color="inherit" className="ship-tray__name">
                  {t('game.ships.hiddenLabel')}
                </Typography>
                <Typography as="span" variant="caption" color="inherit" className="ship-tray__status">
                  <span className="ship-tray__status-text ship-tray__status-text--hidden">{t('game.ships.alive')}</span>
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
