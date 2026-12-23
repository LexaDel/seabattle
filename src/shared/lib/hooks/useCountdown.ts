import { useEffect, useState } from 'react';

const COUNTDOWN_INTERVAL_MS = 1000;

function getRemainingSeconds(deadline: string | null | undefined): number {
  if (deadline === null || deadline === undefined) {
    return 0;
  }

  const deadlineMs = Date.parse(deadline);
  if (Number.isNaN(deadlineMs)) {
    return 0;
  }

  return Math.max(0, Math.ceil((deadlineMs - Date.now()) / COUNTDOWN_INTERVAL_MS));
}

export function useCountdown(deadline: string | null | undefined): number {
  const [remainingSeconds, setRemainingSeconds] = useState(() => getRemainingSeconds(deadline));

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;

    const update = () => {
      const next = getRemainingSeconds(deadline);
      setRemainingSeconds(next);

      if (next === 0 && interval !== undefined) {
        clearInterval(interval);
        interval = undefined;
      }

      return next;
    };

    const initial = update();

    if (initial > 0) {
      interval = setInterval(update, COUNTDOWN_INTERVAL_MS);
    }

    return () => {
      if (interval !== undefined) {
        clearInterval(interval);
      }
    };
  }, [deadline]);

  return remainingSeconds;
}
