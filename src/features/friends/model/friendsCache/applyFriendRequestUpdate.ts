import type { QueryClient } from '@tanstack/react-query';

import type { FriendRequestView } from './friendRequestView';

import { updateFriendsCache } from './updateFriendsCache';

function updateRequestList(requests: FriendRequestView[], request: FriendRequestView): FriendRequestView[] {
  if (request.status !== 'PENDING') {
    return requests.filter((current) => current.id !== request.id);
  }

  const next = requests.filter((current) => current.id !== request.id);
  next.push(request);
  next.sort((left, right) => right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id));

  return next;
}

export function applyFriendRequestUpdate(
  queryClient: QueryClient,
  request: FriendRequestView,
  currentUserId: string,
): void {
  updateFriendsCache(queryClient, (overview) => {
    const isIncomingParticipant = request.receiver.userId === currentUserId;
    const isOutgoingParticipant = request.sender.userId === currentUserId;

    if (!isIncomingParticipant && !isOutgoingParticipant) {
      return overview;
    }

    const incoming = isIncomingParticipant ? updateRequestList(overview.incoming, request) : overview.incoming;
    const outgoing = isOutgoingParticipant ? updateRequestList(overview.outgoing, request) : overview.outgoing;

    return { ...overview, incoming, outgoing };
  });
}
