export const BATTLE_INVITE_TTL_MS = 60_000;

export const INVITE_SEND_RATE_LIMIT = { windowMs: 60_000, max: 10 } as const;
export const INVITE_ACTION_RATE_LIMIT = { windowMs: 60_000, max: 30 } as const;
