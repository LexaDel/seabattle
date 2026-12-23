export interface PlacementFleetGroup {
  size: number;
  count: number;
}

export const STANDARD_PLACEMENT_FLEET: readonly PlacementFleetGroup[] = [
  { size: 4, count: 1 },
  { size: 3, count: 2 },
  { size: 2, count: 3 },
  { size: 1, count: 4 },
];
