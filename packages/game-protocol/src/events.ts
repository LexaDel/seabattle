export const ROOM_EVENTS = {
  CREATE: 'room:create',
  JOIN: 'room:join',
  READY: 'room:ready',
  START: 'room:start',
  PLACEMENT: 'room:placement',
  LEAVE: 'room:leave',
  RECONNECT: 'room:reconnect',
  SURRENDER: 'room:surrender',
  STATE: 'room:state',
  CLOSED: 'room:closed',
  ERROR: 'room:error',
} as const;

export const GAME_EVENTS = {
  SHOT: 'game:shot',
  STATE: 'game:state',
} as const;

export const FRIENDS_EVENTS = {
  REQUEST_NEW: 'friends:request:new',
  REQUEST_UPDATED: 'friends:request:updated',
  FRIEND_REMOVED: 'friends:friend:removed',
  PRESENCE_UPDATED: 'friends:presence:updated',
} as const;

export const INVITE_EVENTS = {
  SEND: 'invite:send',
  ACCEPT: 'invite:accept',
  DECLINE: 'invite:decline',
  CANCEL: 'invite:cancel',
  NEW: 'invite:new',
  UPDATED: 'invite:updated',
  SYNC: 'invite:sync',
} as const;

export function userRoom(userId: string): string {
  return `user:${userId}`;
}
