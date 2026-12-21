import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useLocalGameSetup } from './useLocalGameSetup';
import { LOCAL_GAME_MODE, LOCAL_GAME_SETUP_STEP } from './setupTypes';

describe('useLocalGameSetup', () => {
  it('redirects to online lobby when online mode is selected', () => {
    const onOnlineLobby = vi.fn();
    const { result } = renderHook(() => useLocalGameSetup({ onOnlineLobby }));

    act(() => {
      result.current.selectMode(LOCAL_GAME_MODE.ONLINE);
    });

    expect(onOnlineLobby).toHaveBeenCalledTimes(1);
    expect(result.current.mode).toBe(LOCAL_GAME_MODE.ONLINE);
    expect(result.current.step).toBe(LOCAL_GAME_SETUP_STEP.MODE);
  });

  it('moves to players step for local modes', () => {
    const onOnlineLobby = vi.fn();
    const { result } = renderHook(() => useLocalGameSetup({ onOnlineLobby }));

    act(() => {
      result.current.selectMode(LOCAL_GAME_MODE.VS_COMPUTER);
    });

    expect(onOnlineLobby).not.toHaveBeenCalled();
    expect(result.current.step).toBe(LOCAL_GAME_SETUP_STEP.PLAYERS);
  });
});
