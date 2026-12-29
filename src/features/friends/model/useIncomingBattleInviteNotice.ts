import type { MessageKey } from '@/shared/i18n';

import { useEffect, useRef, useState } from 'react';

const NOTICE_DURATION_MS = 6000;

export function useIncomingBattleInviteNotice(enabled: boolean) {
  const [noticeState, setNoticeState] = useState<{ id: number; messageKey: MessageKey } | null>(null);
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

  const showNotice = (messageKey: MessageKey): void => {
    noticeIdRef.current += 1;
    setNoticeState({ id: noticeIdRef.current, messageKey });
  };

  return {
    noticeMessageKey: enabled && noticeState !== null ? noticeState.messageKey : null,
    showNotice,
  };
}
