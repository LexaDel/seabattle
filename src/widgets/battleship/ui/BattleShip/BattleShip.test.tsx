import type { RowView } from '@/entities/field';
import type { PreparedPlacement } from '@seabattle/game-core';
import type { FC, ReactNode } from 'react';

import { useLocalBattleShip } from '@/pages/local-game/model/useLocalBattleShip';
import { I18nTestProvider } from '@/test/authTestUtils';
import {
  calculateCoordinate,
  CELL_STATE,
  createField,
  createShips,
  GAME_MODE,
  listOfShip,
  ply,
  STEP_TIME,
} from '@seabattle/game-core';
import { act, fireEvent, render as rtlRender, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BattleShipGameView } from '../../model';

import { BattleShip } from './BattleShip';

interface BoardSectionStubProps {
  title: string;
  playerID: string;
  field: RowView[];
  onCellClick?: (x: number, y: number) => void;
  showShips?: boolean;
  headerRight?: ReactNode;
}

interface PlayerInfoFormStubProps {
  player: { name: string };
  active: boolean;
  position: string;
}

interface PlayerInfoBarStubProps {
  players: readonly { id: string; name: string }[];
  activePlayerId: string | null;
  turnOwner: string;
  onInfoClick: (playerId: string) => void;
}

interface InfoPlayerModalStubProps {
  player: { name: string };
  active: boolean;
  position: 'left' | 'right';
  onClose: () => void;
}

interface GameOverStubProps {
  outcome: string;
  winner?: string;
  hasWinner: boolean;
  stats: { label: string; value: number | string }[];
  onBack?: () => void;
  backPending?: boolean;
}

vi.mock('./BoardSection', () => ({
  BoardSection: (({ title, playerID, onCellClick, showShips, headerRight }: BoardSectionStubProps) => {
    const handleFirstCellClick = () => onCellClick?.(0, 0);
    const handleSecondCellClick = () => onCellClick?.(0, 1);

    return (
      <section
        data-testid={`board-${playerID}`}
        data-title={title}
        data-show-ships={String(showShips ?? false)}
        data-clickable={String(onCellClick !== undefined)}
      >
        {headerRight}
        <button type="button" data-testid={`cell-${playerID}-0-0`} onClick={handleFirstCellClick}>
          0:0
        </button>
        <button type="button" data-testid={`cell-${playerID}-0-1`} onClick={handleSecondCellClick}>
          0:1
        </button>
      </section>
    );
  }) satisfies FC<BoardSectionStubProps>,
}));

vi.mock('./PlayerInfoBar', () => ({
  PlayerInfoBar: (({ players, activePlayerId, turnOwner, onInfoClick }: PlayerInfoBarStubProps) => (
    <div data-testid="player-info-bar" data-active-player-id={activePlayerId ?? ''} data-turn-owner={turnOwner}>
      {players.map((player) => {
        const handleInfoClick = () => onInfoClick(player.id);

        return (
          <button key={player.id} type="button" data-testid={`info-btn-${player.id}`} onClick={handleInfoClick}>
            {player.name}
          </button>
        );
      })}
    </div>
  )) satisfies FC<PlayerInfoBarStubProps>,
}));

vi.mock('./InfoPlayerModal', () => ({
  InfoPlayerModal: (({ player, active, position, onClose }: InfoPlayerModalStubProps) => (
    <div
      role="dialog"
      data-testid="info-player-modal"
      data-player-name={player.name}
      data-active={String(active)}
      data-position={position}
    >
      <button type="button" onClick={onClose}>
        stub-close
      </button>
    </div>
  )) satisfies FC<InfoPlayerModalStubProps>,
}));

vi.mock('../GameOver', () => ({
  GameOver: (({ outcome, winner, hasWinner, stats, onBack, backPending }: GameOverStubProps) => (
    <div
      role="dialog"
      data-testid="game-over"
      data-outcome={outcome}
      data-winner={winner ?? ''}
      data-has-winner={String(hasWinner)}
      data-stats-count={String(stats.length)}
    >
      <button type="button" onClick={onBack} disabled={backPending}>
        stub-back
      </button>
    </div>
  )) satisfies FC<GameOverStubProps>,
}));

vi.mock('@/entities/player', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/entities/player')>();

  return {
    ...actual,
    PlayerInfoForm: (({ player, active, position }: PlayerInfoFormStubProps) => (
      <div data-testid={`player-info-${position}`} data-player-name={player.name} data-active={String(active)} />
    )) satisfies FC<PlayerInfoFormStubProps>,
  };
});

vi.mock('@seabattle/game-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@seabattle/game-core')>();

  return {
    ...actual,
    calculateCoordinate: vi.fn(),
    highlightRiskCells: vi.fn(),
    ply: vi.fn(),
  };
});

const plyMock = vi.mocked(ply);
const calculateCoordinateMock = vi.mocked(calculateCoordinate);

const render = (ui: ReactNode) =>
  rtlRender(ui, {
    wrapper: ({ children }: { children: ReactNode }) => <I18nTestProvider>{children}</I18nTestProvider>,
  });

const createGameView = (overrides: Partial<BattleShipGameView> = {}): BattleShipGameView => ({
  status: 'IN_PROGRESS',
  currentTurnPlayerId: 'Alice',
  winnerId: null,
  players: [
    { id: 'Alice', name: 'Alice', kills: 0, misses: 0 },
    { id: 'Bob', name: 'Bob', kills: 0, misses: 0 },
  ],
  ownField: createField(10),
  enemyField: createField(10),
  ...overrides,
});

function createEmptyPlacement(): PreparedPlacement {
  return { field: createField(10), ships: createShips(listOfShip) };
}

const EMPTY_PLACEMENTS = { player1: createEmptyPlacement(), player2: createEmptyPlacement() };

const LocalBattle: FC<{
  players: string[];
  gameMode: string;
  placements?: Parameters<typeof useLocalBattleShip>[3];
}> = ({ players, gameMode, placements }) => {
  const { gameView, onShot } = useLocalBattleShip(players, gameMode, undefined, placements);

  return <BattleShip gameView={gameView} onShot={onShot} />;
};

describe('BattleShip', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    plyMock.mockImplementation((cell, player, currentGameState) => ({
      gameState: currentGameState === 'Alice' ? 'Bob' : 'Alice',
      message: 'Попал',
      player,
      winner: '',
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('passes players, active turn and board titles to child components on first player turn', () => {
    const onShot = vi.fn();
    render(<BattleShip gameView={createGameView()} onShot={onShot} />);

    expect(screen.getByTestId('player-info-left').getAttribute('data-player-name')).toBe('Alice');
    expect(screen.getByTestId('player-info-left').getAttribute('data-active')).toBe('true');
    expect(screen.getByTestId('player-info-right').getAttribute('data-player-name')).toBe('Bob');
    expect(screen.getByTestId('player-info-right').getAttribute('data-active')).toBe('false');

    expect(screen.getByTestId('player-info-bar').getAttribute('data-active-player-id')).toBe('Alice');
    expect(screen.getByTestId('player-info-bar').getAttribute('data-turn-owner')).toBe('player');

    expect(screen.getByTestId('board-own').getAttribute('data-title')).toBe('Ваше поле');
    expect(screen.getByTestId('board-enemy').getAttribute('data-title')).toBe('Поле соперника');
    expect(screen.getByTestId('board-own').getAttribute('data-clickable')).toBe('false');
    expect(screen.getByTestId('board-enemy').getAttribute('data-clickable')).toBe('true');

    fireEvent.click(screen.getByTestId('cell-own-0-0'));
    expect(onShot).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('cell-enemy-0-0'));
    expect(onShot).toHaveBeenCalledWith(0, 0);
  });

  it('allows shooting on own board in hot-seat second player turn and ignores non-empty cells', () => {
    const onShot = vi.fn();
    const ownField = createField(10);
    ownField[0].cells[0].state = CELL_STATE.MISS;
    render(<BattleShip gameView={createGameView({ currentTurnPlayerId: 'Bob', ownField })} onShot={onShot} />);

    expect(screen.getByTestId('player-info-left').getAttribute('data-active')).toBe('false');
    expect(screen.getByTestId('player-info-right').getAttribute('data-active')).toBe('true');
    expect(screen.getByTestId('board-own').getAttribute('data-clickable')).toBe('true');
    expect(screen.getByTestId('board-enemy').getAttribute('data-clickable')).toBe('false');

    fireEvent.click(screen.getByTestId('cell-own-0-0'));
    expect(onShot).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('cell-own-0-1'));
    expect(onShot).toHaveBeenCalledWith(0, 1);

    fireEvent.click(screen.getByTestId('cell-enemy-0-1'));
    expect(onShot).toHaveBeenCalledTimes(1);
  });

  it('disables shooting and marks enemy turn when perspective player is not active', () => {
    const onShot = vi.fn();
    render(
      <BattleShip
        gameView={createGameView({ currentTurnPlayerId: 'Bob' })}
        perspectivePlayerId="Alice"
        onShot={onShot}
      />,
    );

    expect(screen.getByTestId('player-info-bar').getAttribute('data-turn-owner')).toBe('enemy');
    expect(screen.getByTestId('board-own').getAttribute('data-clickable')).toBe('false');
    expect(screen.getByTestId('board-enemy').getAttribute('data-clickable')).toBe('false');
  });

  it('disables shooting when onShot is missing, turn is null or current player is computer', () => {
    const gameViewNoHandler = createGameView();
    const { rerender } = render(<BattleShip gameView={gameViewNoHandler} />);
    expect(screen.getByTestId('board-enemy').getAttribute('data-clickable')).toBe('false');

    rerender(<BattleShip gameView={createGameView({ currentTurnPlayerId: null })} onShot={vi.fn()} />);
    expect(screen.getByTestId('board-enemy').getAttribute('data-clickable')).toBe('false');
    expect(screen.getByTestId('player-info-bar').getAttribute('data-active-player-id')).toBe('');

    const pcGameView = createGameView({
      currentTurnPlayerId: 'pc',
      players: [
        { id: 'Alice', name: 'Alice', kills: 0, misses: 0 },
        { id: 'pc', name: 'Computer', kills: 0, misses: 0, isPC: true },
      ],
    });
    rerender(<BattleShip gameView={pcGameView} perspectivePlayerId="Alice" onShot={vi.fn()} />);
    expect(screen.getByTestId('player-info-bar').getAttribute('data-turn-owner')).toBe('enemy');
    expect(screen.getByTestId('board-enemy').getAttribute('data-clickable')).toBe('false');
  });

  it('toggles own ships visibility through checkbox and keeps enemy ships hidden', () => {
    render(<BattleShip gameView={createGameView()} onShot={vi.fn()} />);

    expect(screen.getByTestId('board-own').getAttribute('data-show-ships')).toBe('true');
    expect(screen.getByTestId('board-enemy').getAttribute('data-show-ships')).toBe('false');

    fireEvent.click(screen.getByRole('checkbox', { name: 'Показать корабли' }));

    expect(screen.getByTestId('board-own').getAttribute('data-show-ships')).toBe('false');
    expect(screen.getByTestId('board-enemy').getAttribute('data-show-ships')).toBe('false');
  });

  it('opens and closes info player modal with selected player props', () => {
    render(<BattleShip gameView={createGameView({ currentTurnPlayerId: 'Bob' })} onShot={vi.fn()} />);

    expect(screen.queryByTestId('info-player-modal')).toBeNull();

    fireEvent.click(screen.getByTestId('info-btn-Alice'));
    let modal = screen.getByTestId('info-player-modal');
    expect(modal.getAttribute('data-player-name')).toBe('Alice');
    expect(modal.getAttribute('data-active')).toBe('false');
    expect(modal.getAttribute('data-position')).toBe('left');

    fireEvent.click(screen.getByRole('button', { name: 'stub-close' }));
    expect(screen.queryByTestId('info-player-modal')).toBeNull();

    fireEvent.click(screen.getByTestId('info-btn-Bob'));
    modal = screen.getByTestId('info-player-modal');
    expect(modal.getAttribute('data-player-name')).toBe('Bob');
    expect(modal.getAttribute('data-active')).toBe('true');
    expect(modal.getAttribute('data-position')).toBe('right');
  });

  it('renders GameOver with summary and forwards onBack and backPending when game is finished', () => {
    const onBack = vi.fn();
    render(
      <BattleShip
        gameView={createGameView({ status: 'FINISHED', winnerId: 'Alice' })}
        perspectivePlayerId="Alice"
        onBack={onBack}
        backPending
      />,
    );

    const gameOver = screen.getByTestId('game-over');
    expect(gameOver.getAttribute('data-outcome')).toBe('win');
    expect(gameOver.getAttribute('data-winner')).toBe('Alice');
    expect(gameOver.getAttribute('data-has-winner')).toBe('true');
    expect(screen.queryByTestId('board-own')).toBeNull();
    expect(screen.queryByTestId('board-enemy')).toBeNull();
    expect((screen.getByRole('button', { name: 'stub-back' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('renders neutral GameOver without winner when winnerId is null and calls onBack', () => {
    const onBack = vi.fn();
    render(<BattleShip gameView={createGameView({ status: 'FORFEITED', winnerId: null })} onBack={onBack} />);

    const gameOver = screen.getByTestId('game-over');
    expect(gameOver.getAttribute('data-outcome')).toBe('neutral');
    expect(gameOver.getAttribute('data-winner')).toBe('');
    expect(gameOver.getAttribute('data-has-winner')).toBe('false');
    const backButton = screen.getByRole('button', { name: 'stub-back' }) as HTMLButtonElement;
    expect(backButton.disabled).toBe(false);

    fireEvent.click(backButton);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('integrates with useLocalBattleShip to apply a shot and switch the active player', () => {
    render(<LocalBattle players={['Alice', 'Bob']} gameMode={GAME_MODE.USER_VS_USER} placements={EMPTY_PLACEMENTS} />);

    expect(screen.getByTestId('player-info-left').getAttribute('data-active')).toBe('true');
    fireEvent.click(screen.getByTestId('cell-enemy-0-0'));

    expect(plyMock).toHaveBeenCalledTimes(1);
    expect(plyMock.mock.calls[0][0]).toMatchObject({ x: 0, y: 0 });
    expect(plyMock.mock.calls[0][1].name).toBe('Alice');

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });

    expect(screen.getByTestId('player-info-right').getAttribute('data-active')).toBe('true');
    fireEvent.click(screen.getByTestId('cell-own-0-0'));
    expect(plyMock).toHaveBeenCalledTimes(2);
    expect(plyMock.mock.calls[1][1].name).toBe('Bob');
  });

  it('lets the computer shoot after the turn passes to it', () => {
    calculateCoordinateMock.mockReturnValue({ x: 2, y: 3 });
    plyMock.mockImplementation((cell, player, currentGameState) => ({
      gameState: currentGameState === 'Alice' ? 'computer' : 'Alice',
      message: 'Промахал',
      player,
      winner: '',
    }));
    render(<LocalBattle players={['Alice']} gameMode={GAME_MODE.USER_VS_PC} placements={EMPTY_PLACEMENTS} />);

    fireEvent.click(screen.getByTestId('cell-enemy-0-0'));
    expect(plyMock).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });
    expect(calculateCoordinateMock).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(900);
    });

    expect(calculateCoordinateMock).toHaveBeenCalledTimes(1);
    expect(plyMock).toHaveBeenCalledTimes(2);
    expect(plyMock.mock.calls[1][0]).toMatchObject({ x: 2, y: 3 });
    expect(plyMock.mock.calls[1][1].name).toBe('computer');
  });
});
