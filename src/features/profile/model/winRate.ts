export function getWinRate(wins: number, losses: number): number | null {
  const total = wins + losses;

  if (total === 0) {
    return null;
  }

  return Math.round((wins / total) * 100);
}
