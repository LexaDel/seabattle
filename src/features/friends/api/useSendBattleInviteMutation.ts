import { ERROR_CODES, extractErrorCode } from '@seabattle/game-protocol';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { SendBattleInviteInput } from '../model/types';

import { applyOutgoingBattleInvite } from '../model/battleInvitesCache';
import { FRIENDS_QUERY_KEY } from '../model/friendsCache';
import { sendBattleInviteToFriend } from './sendBattleInviteToFriend';

export function useSendBattleInviteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SendBattleInviteInput) => sendBattleInviteToFriend(input),
    onSuccess: (invite) => {
      applyOutgoingBattleInvite(queryClient, invite);
    },
    onError: (error) => {
      if (extractErrorCode(error) === ERROR_CODES.FRIEND_OFFLINE) {
        void queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY });
      }
    },
  });
}
