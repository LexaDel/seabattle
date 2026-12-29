import { useMutation, useQueryClient } from '@tanstack/react-query';

import { applyOutgoingBattleInvite } from '../model/battleInvitesCache';
import { cancelBattleInvite } from './cancelBattleInvite';

export function useCancelBattleInviteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (inviteId: string) => cancelBattleInvite(inviteId),
    onSuccess: (invite) => {
      applyOutgoingBattleInvite(queryClient, invite);
    },
  });
}
