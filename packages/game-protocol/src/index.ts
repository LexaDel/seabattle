export { ERROR_CODES, errorCodeSchema, extractErrorCode, isErrorCode } from './errors';
export type { ErrorCode } from './errors';

export { FRIENDS_EVENTS, GAME_EVENTS, INVITE_EVENTS, ROOM_EVENTS, userRoom } from './events';

export {
  parsePlacementPayload,
  parseReadyPayload,
  parseRoomCodePayload,
  parseShotPayload,
  placementOrientationSchema,
  placementPayloadSchema,
  placementShipSchema,
  readyPayloadSchema,
  roomCodePayloadSchema,
  roomCodeSchema,
  shotPayloadSchema,
} from './room/room.schemas';
export type {
  PlacementOrientation,
  PlacementPayload,
  PlacementShipPayload,
  ReadyPayload,
  RoomCode,
  RoomCodePayload,
  ShotPayload,
} from './room/room.schemas';

export type {
  FieldCellState,
  FieldCellView,
  FieldRowView,
  FieldView,
  GamePlayerView,
  GameStateEvent,
  GameStateView,
  LeaveRoomResult,
  PlacementResult,
  PlayerFleetView,
  PlayerGameView,
  PlayerShipView,
  RoomClosedEvent,
  RoomErrorEvent,
  RoomPlacementView,
  RoomPlayerView,
  RoomStatus,
  RoomView,
  ShotResult,
} from './room/room.types';

export { toPlacementPayload } from './room/toPlacementPayload';

export type { SocketAck, SocketAckError, SocketAckSuccess } from './socketAck';

export {
  inviteIdPayloadSchema,
  inviteSendPayloadSchema,
  inviteSyncPayloadSchema,
  battleInviteEventPayloadSchema,
  battleInviteStatusSchema,
  battleInviteSyncResultSchema,
  battleInviteUserRefSchema,
  battleInviteViewSchema,
  parseInviteIdPayload,
  parseInviteSendPayload,
  parseInviteSyncPayload,
} from './invites/invite.schemas';
export type {
  BattleInviteEventPayload,
  BattleInviteStatusView,
  BattleInviteSyncResult,
  BattleInviteView,
  InviteIdPayload,
  InviteSendPayload,
  InviteSyncPayload,
} from './invites/invite.schemas';

export {
  friendRequestEventPayloadSchema,
  friendRequestViewPayloadSchema,
  friendsFriendRemovedPayloadSchema,
  friendsPresenceUpdatedSchema,
} from './friends/friends.schemas';
export type {
  FriendRequestEventPayload,
  FriendsFriendRemovedPayload,
  FriendsPresenceUpdatedPayload,
} from './friends/friends.schemas';
