import { z } from 'zod';

export const ERROR_CODES = {
  NETWORK_ERROR: 'NETWORK_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  FORBIDDEN: 'FORBIDDEN',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  GONE: 'GONE',
  RATE_LIMITED: 'RATE_LIMITED',
  UNSUPPORTED_PERIOD: 'UNSUPPORTED_PERIOD',
  IDEMPOTENCY_IN_PROGRESS: 'IDEMPOTENCY_IN_PROGRESS',
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  FRIEND_SELF_REQUEST: 'FRIEND_SELF_REQUEST',
  ALREADY_FRIENDS: 'ALREADY_FRIENDS',
  FRIEND_REQUEST_PROCESSED: 'FRIEND_REQUEST_PROCESSED',
  NOT_FRIENDS: 'NOT_FRIENDS',
  FRIEND_OFFLINE: 'FRIEND_OFFLINE',
  INVITE_EXPIRED: 'INVITE_EXPIRED',
  INVITE_NOT_PENDING: 'INVITE_NOT_PENDING',
  INVITE_ROOM_UNAVAILABLE: 'INVITE_ROOM_UNAVAILABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

const ERROR_CODE_VALUES = Object.values(ERROR_CODES) as [ErrorCode, ...ErrorCode[]];

export const errorCodeSchema = z.enum(ERROR_CODE_VALUES);

const errorWithCodeSchema = z.object({ code: errorCodeSchema });
const errorWithNestedCodeSchema = z.object({ data: z.object({ code: errorCodeSchema }) });

export function isErrorCode(value: unknown): value is ErrorCode {
  return errorCodeSchema.safeParse(value).success;
}

export function extractErrorCode(error: unknown): ErrorCode | null {
  const directResult = errorWithCodeSchema.safeParse(error);

  if (directResult.success) {
    return directResult.data.code;
  }

  const nestedResult = errorWithNestedCodeSchema.safeParse(error);

  return nestedResult.success ? nestedResult.data.data.code : null;
}
