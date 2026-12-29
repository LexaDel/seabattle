import { useMutation, useQueryClient } from '@tanstack/react-query';

import { removeIncomingBattleInvite } from '../model/battleInvitesCache';
import { acceptBattleInvite } from './acceptBattleInvite';

export function useAcceptBattleInviteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (inviteId: string) => acceptBattleInvite(inviteId),
    onSuccess: (_room, inviteId) => {
      removeIncomingBattleInvite(queryClient, inviteId);
    },
  });
}
