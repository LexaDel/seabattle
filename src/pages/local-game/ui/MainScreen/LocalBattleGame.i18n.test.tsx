import type { BattleShipGameView } from '@/widgets/battleship';
import type { FC } from 'react';

import { I18nProvider, useI18n } from '@/shared/i18n';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { useLocalBattleShip } from '../../model/useLocalBattleShip';
import { LocalBattleGame } from './LocalBattleGame';

const gameView: BattleShipGameView = {
  status: 'IN_PROGRESS',
  currentTurnPlayerId: 'p2',
  winnerId: null,
  players: [
    { id: 'p1', name: 'Alice', kills: 0, misses: 0 },
    { id: 'p2', name: 'Bob', kills: 0, misses: 0 },
  ],
  ownField: [],
  enemyField: [],
};

vi.mock('../../model/useLocalBattleShip', () => ({
  useLocalBattleShip: vi.fn(() => ({ gameView, onShot: vi.fn(), perspectivePlayerId: 'p2' })),
}));

vi.mock('@/widgets/battleship', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/widgets/battleship')>();
  return {
    ...actual,
    BattleShip: (props: { gameView: BattleShipGameView }) => (
      <div data-testid="battle-ship-mock">turn:{props.gameView.currentTurnPlayerId}</div>
    ),
  };
});

const LangSwitch: FC = () => {
  const { setPreference } = useI18n();
  return (
    <button type="button" onClick={() => void setPreference('en')}>
      switch-en
    </button>
  );
};

describe('LocalBattleGame i18n', () => {
  it('keeps handoff state when locale changes during hot-seat game', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem('seabattle.locale', 'ru');

    render(
      <I18nProvider>
        <LangSwitch />
        <LocalBattleGame players={['Alice', 'Bob']} onBack={vi.fn()} />
      </I18nProvider>,
    );

    // Hot-seat starts with handoff before the first confirmed turn.
    expect(screen.getByRole('heading', { name: 'Передайте устройство' })).toBeTruthy();
    expect(screen.getByText('Я Bob, мой ход')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'switch-en' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Pass the device' })).toBeTruthy();
    });

    // Handoff/state was not reset by locale switch.
    expect(screen.getByText("I'm Bob, my turn")).toBeTruthy();
    expect(screen.queryByTestId('battle-ship-mock')).toBeNull();

    await user.click(screen.getByRole('button', { name: "I'm Bob, my turn" }));
    expect(screen.getByTestId('battle-ship-mock').textContent).toBe('turn:p2');
  });
});
