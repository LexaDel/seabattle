import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useLocalGameSetup } from './useLocalGameSetup';
import { AI_DIFFICULTY, LOCAL_GAME_MODE, LOCAL_GAME_SETUP_STEP } from './setupTypes';

describe('useLocalGameSetup', () => {
  it('redirects to online lobby when online mode is selected', () => {
    const onOnlineLobby = vi.fn();
    const onExit = vi.fn();
    const { result } = renderHook(() => useLocalGameSetup({ onOnlineLobby, onExit }));

    act(() => {
      result.current.selectMode(LOCAL_GAME_MODE.ONLINE);
    });

    expect(onOnlineLobby).toHaveBeenCalledTimes(1);
    expect(onExit).not.toHaveBeenCalled();
    expect(result.current.mode).toBe(LOCAL_GAME_MODE.ONLINE);
    expect(result.current.step).toBe(LOCAL_GAME_SETUP_STEP.MODE);
  });

  it('moves to players step for local modes', () => {
    const onOnlineLobby = vi.fn();
    const onExit = vi.fn();
    const { result } = renderHook(() => useLocalGameSetup({ onOnlineLobby, onExit }));

    act(() => {
      result.current.selectMode(LOCAL_GAME_MODE.VS_COMPUTER);
    });

    expect(onOnlineLobby).not.toHaveBeenCalled();
    expect(result.current.step).toBe(LOCAL_GAME_SETUP_STEP.PLAYERS);
  });

  it('goes through vs computer flow and preserves selected values when going back', () => {
    const onOnlineLobby = vi.fn();
    const onExit = vi.fn();
    const { result } = renderHook(() => useLocalGameSetup({ onOnlineLobby, onExit }));

    act(() => {
      result.current.selectMode(LOCAL_GAME_MODE.VS_COMPUTER);
    });
    act(() => {
      result.current.selectPlayers(['Alice']);
    });
    act(() => {
      result.current.selectDifficulty(AI_DIFFICULTY.HARD);
    });

    expect(result.current.step).toBe(LOCAL_GAME_SETUP_STEP.PLACEMENT);

    act(() => {
      result.current.goBack();
    });

    expect(result.current.step).toBe(LOCAL_GAME_SETUP_STEP.DIFFICULTY);
    expect(result.current.mode).toBe(LOCAL_GAME_MODE.VS_COMPUTER);
    expect(result.current.playerNames).toEqual(['Alice']);
    expect(result.current.difficulty).toBe(AI_DIFFICULTY.HARD);

    act(() => {
      result.current.goBack();
    });

    expect(result.current.step).toBe(LOCAL_GAME_SETUP_STEP.PLAYERS);
    expect(result.current.playerNames).toEqual(['Alice']);
    expect(result.current.difficulty).toBe(AI_DIFFICULTY.HARD);
  });

  it('skips difficulty for hot-seat and keeps back navigation consistent', () => {
    const onOnlineLobby = vi.fn();
    const onExit = vi.fn();
    const { result } = renderHook(() => useLocalGameSetup({ onOnlineLobby, onExit }));

    act(() => {
      result.current.selectMode(LOCAL_GAME_MODE.HOT_SEAT);
    });
    act(() => {
      result.current.selectPlayers(['Alice', 'Bob']);
    });

    expect(result.current.step).toBe(LOCAL_GAME_SETUP_STEP.PLACEMENT);
    expect(result.current.difficulty).toBeNull();

    act(() => {
      result.current.goBack();
    });

    expect(result.current.step).toBe(LOCAL_GAME_SETUP_STEP.PLAYERS);
    expect(result.current.playerNames).toEqual(['Alice', 'Bob']);

    act(() => {
      result.current.goBack();
    });

    expect(result.current.step).toBe(LOCAL_GAME_SETUP_STEP.MODE);
    expect(result.current.mode).toBe(LOCAL_GAME_MODE.HOT_SEAT);
  });

  it('exits from the first setup step', () => {
    const onOnlineLobby = vi.fn();
    const onExit = vi.fn();
    const { result } = renderHook(() => useLocalGameSetup({ onOnlineLobby, onExit }));

    act(() => {
      result.current.goBack();
    });

    expect(onExit).toHaveBeenCalledTimes(1);
    expect(result.current.step).toBe(LOCAL_GAME_SETUP_STEP.MODE);
  });

  it('clears setup state on reset', () => {
    const onOnlineLobby = vi.fn();
    const onExit = vi.fn();
    const { result } = renderHook(() => useLocalGameSetup({ onOnlineLobby, onExit }));

    act(() => {
      result.current.selectMode(LOCAL_GAME_MODE.VS_COMPUTER);
    });
    act(() => {
      result.current.selectPlayers(['Alice']);
    });
    act(() => {
      result.current.selectDifficulty(AI_DIFFICULTY.MEDIUM);
    });
    act(() => {
      result.current.resetSetup();
    });

    expect(result.current.step).toBe(LOCAL_GAME_SETUP_STEP.MODE);
    expect(result.current.mode).toBeNull();
    expect(result.current.playerNames).toEqual([]);
    expect(result.current.difficulty).toBeNull();
  });
});
