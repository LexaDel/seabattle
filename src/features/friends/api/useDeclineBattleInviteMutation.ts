import { useMutation, useQueryClient } from '@tanstack/react-query';

import { applyIncomingBattleInvite } from '../model/battleInvitesCache';
import { declineBattleInvite } from './declineBattleInvite';

export function useDeclineBattleInviteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (inviteId: string) => declineBattleInvite(inviteId),
    onSuccess: (invite) => {
      applyIncomingBattleInvite(queryClient, invite);
    },
  });
}
