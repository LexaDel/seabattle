import type { PlayerGameView } from '@seabattle/game-protocol';

import { createOnlineGameView } from './createOnlineGameView';

export function useOnlineGameView(view: PlayerGameView, currentUserId: string) {
  return createOnlineGameView(view, currentUserId);
}
