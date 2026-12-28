import type { ShipStatsView } from './model.js';

export function mapShipStats(
  hasShipStats: boolean,
  stats: Array<{ shipSize: number; count: number }> | null | undefined,
): ShipStatsView | null {
  if (!hasShipStats || !stats) {
    return null;
  }

  const result: ShipStatsView = { '1': 0, '2': 0, '3': 0, '4': 0 };

  for (const stat of stats) {
    if (stat.shipSize >= 1 && stat.shipSize <= 4) {
      result[String(stat.shipSize) as keyof ShipStatsView] += stat.count;
    }
  }

  return result;
}
