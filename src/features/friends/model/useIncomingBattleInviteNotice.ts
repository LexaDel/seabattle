import type { MessageKey, MessageValues } from '@/shared/i18n';

import { useCallback, useEffect, useRef, useState } from 'react';

const NOTICE_DURATION_MS = 6000;

export function useIncomingBattleInviteNotice(enabled: boolean) {
  const [noticeState, setNoticeState] = useState<{
    id: number;
    messageKey: MessageKey;
    values?: MessageValues;
  } | null>(null);
  const noticeIdRef = useRef(0);

  useEffect(() => {
    if (noticeState === null) {
      return undefined;
    }

    const timerId = setTimeout(() => {
      setNoticeState(null);
    }, NOTICE_DURATION_MS);

    return () => clearTimeout(timerId);
  }, [noticeState]);

  const showNotice = useCallback((messageKey: MessageKey, values?: MessageValues): void => {
    noticeIdRef.current += 1;
    setNoticeState({ id: noticeIdRef.current, messageKey, values });
  }, []);

  const isVisible = enabled && noticeState !== null;

  return {
    noticeMessageKey: isVisible ? noticeState.messageKey : null,
    noticeValues: isVisible ? (noticeState.values ?? null) : null,
    showNotice,
  };
}
