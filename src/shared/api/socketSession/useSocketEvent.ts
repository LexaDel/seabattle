import type { Socket } from 'socket.io-client';

import { useEffect, useRef } from 'react';

import { socketSessionManager } from './socketSessionManager';

type SocketListener = Parameters<Socket['on']>[1];

export function useSocketEvent(event: string, handler: SocketListener): void {
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    const listener: SocketListener = (...args) => {
      handlerRef.current(...args);
    };

    return socketSessionManager.on(event, listener);
  }, [event]);
}
