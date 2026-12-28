export function summarizeUserCounters(
  userCounters: ReadonlyMap<string, { wins: number; losses: number }>,
  historyWinsByUser: ReadonlyMap<string, number>,
  historyLossesByUser: ReadonlyMap<string, number>,
): {
  usersWithWinsMismatch: number;
  usersWithLossesMismatch: number;
  usersWithAnyMismatch: number;
} {
  const allUserIds = new Set([...userCounters.keys(), ...historyWinsByUser.keys(), ...historyLossesByUser.keys()]);
  let usersWithWinsMismatch = 0;
  let usersWithLossesMismatch = 0;
  let usersWithAnyMismatch = 0;

  for (const userId of allUserIds) {
    const counters = userCounters.get(userId) ?? { wins: 0, losses: 0 };
    const winsMismatch = counters.wins !== (historyWinsByUser.get(userId) ?? 0);
    const lossesMismatch = counters.losses !== (historyLossesByUser.get(userId) ?? 0);

    if (winsMismatch) {
      usersWithWinsMismatch += 1;
    }

    if (lossesMismatch) {
      usersWithLossesMismatch += 1;
    }

    if (winsMismatch || lossesMismatch) {
      usersWithAnyMismatch += 1;
    }
  }

  return {
    usersWithWinsMismatch,
    usersWithLossesMismatch,
    usersWithAnyMismatch,
  };
}
