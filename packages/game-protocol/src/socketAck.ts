import type { ErrorCode } from './errors';

export interface SocketAckSuccess<T> {
  success: true;
  data: T;
}

export interface SocketAckError {
  success: false;
  message: string;
  code?: ErrorCode;
}

export type SocketAck<T> = SocketAckSuccess<T> | SocketAckError;
