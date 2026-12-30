import type { ExtendedStats } from './types';

const SHIP_SIZE_LABELS = [
  ['1', 'game.ships.name1'],
  ['2', 'game.ships.name2'],
  ['3', 'game.ships.name3'],
  ['4', 'game.ships.name4'],
] as const;

export interface ShipsSunkBreakdownRow {
  size: '1' | '2' | '3' | '4';
  count: number | null;
  labelKey: (typeof SHIP_SIZE_LABELS)[number][1];
}

export interface ShipsSunkBreakdownModel {
  maxCount: number;
  rows: ShipsSunkBreakdownRow[];
}

const safeCount = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0);

export function getShipsSunkBreakdown(shipsSunk: ExtendedStats['shipsSunk'] | undefined): ShipsSunkBreakdownModel {
  if (shipsSunk === null || shipsSunk === undefined) {
    return {
      maxCount: 1,
      rows: SHIP_SIZE_LABELS.map(([size, labelKey]) => ({ size, count: null, labelKey })),
    };
  }

  const cleanShips = {
    '1': safeCount(shipsSunk['1']),
    '2': safeCount(shipsSunk['2']),
    '3': safeCount(shipsSunk['3']),
    '4': safeCount(shipsSunk['4']),
  };
  const maxCount = Math.max(1, cleanShips['1'], cleanShips['2'], cleanShips['3'], cleanShips['4']);

  return {
    maxCount,
    rows: SHIP_SIZE_LABELS.map(([size, labelKey]) => ({ size, count: cleanShips[size], labelKey })),
  };
}
