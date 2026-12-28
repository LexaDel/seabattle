export function mapAccuracy(hasShots: boolean, shots: number | null, hits: number | null): number | null {
  if (!hasShots || shots === null || hits === null || shots <= 0) {
    return null;
  }

  return hits / shots;
}
