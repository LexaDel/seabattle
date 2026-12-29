import { useEffect, useState } from 'react';

const EXPIRY_CHECK_INTERVAL_MS = 1000;

export function useIncomingInviteExpiryClock(nextExpiryMs: number | null): number {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (nextExpiryMs === null) {
      return undefined;
    }

    const intervalId = setInterval(() => {
      setNowMs(Date.now());
    }, EXPIRY_CHECK_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [nextExpiryMs]);

  return nowMs;
}
