import { createFleetView, createHiddenFleetView } from '@/test/fleetTestUtils';
import { createFieldView, createPlayerGameView } from '@/test/onlineLobbyTestUtils';
import { describe, expect, it } from 'vitest';

import { createOnlineGameView } from './createOnlineGameView';

describe('createOnlineGameView', () => {
  it('shows the enemy field for the current user turn', () => {
    const ownField = createFieldView({ size: 10 });
    const enemyField = createFieldView({ size: 10 });
    const view = createPlayerGameView({ ownField, enemyField });

    expect(createOnlineGameView(view, 'user-1').field).toBe(enemyField.rows);
  });

  it('shows the own field for the opponent turn', () => {
    const ownField = createFieldView({ size: 10 });
    const enemyField = createFieldView({ size: 10 });
    const view = createPlayerGameView({ ownField, enemyField, game: { currentTurnUserId: 'user-2' } });

    expect(createOnlineGameView(view, 'user-1').field).toBe(ownField.rows);
  });

  it('maps players and the winner', () => {
    const view = createPlayerGameView({
      game: {
        status: 'FINISHED',
        winnerId: 'user-2',
        players: [
          { id: 'user-1', displayName: 'Alice', kills: 2, misses: 3 },
          { id: 'user-2', displayName: 'Bob', kills: 10, misses: 1 },
        ],
      },
    });
    const gameView = createOnlineGameView(view, 'user-1');

    expect(gameView.status).toBe('FINISHED');
    expect(gameView.winnerId).toBe('user-2');
    expect(gameView.players).toEqual([
      expect.objectContaining({ id: 'user-1', name: 'Alice', kills: 2, misses: 3, fleet: view.ownFleet }),
      expect.objectContaining({ id: 'user-2', name: 'Bob', kills: 10, misses: 1, fleet: view.enemyFleet }),
    ]);
  });

  it('gives the current user the own fleet and the opponent the hidden enemy fleet', () => {
    const ownFleet = createFleetView();
    const enemyFleet = createHiddenFleetView(8, 10);
    const view = createPlayerGameView({ ownFleet, enemyFleet });

    const gameView = createOnlineGameView(view, 'user-2');

    expect(gameView.players.find((player) => player.id === 'user-2')?.fleet).toBe(ownFleet);
    expect(gameView.players.find((player) => player.id === 'user-1')?.fleet).toBe(enemyFleet);
  });
});
