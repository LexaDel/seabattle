import { describe, expect, it } from 'vitest';

import { getLocalGameSetupSteps } from './getLocalGameSetupSteps';
import { LOCAL_GAME_MODE, LOCAL_GAME_SETUP_STEP } from './setupTypes';

describe('getLocalGameSetupSteps', () => {
  it('returns setup flow without difficulty for hot-seat', () => {
    expect(getLocalGameSetupSteps(LOCAL_GAME_MODE.HOT_SEAT)).toEqual([
      LOCAL_GAME_SETUP_STEP.MODE,
      LOCAL_GAME_SETUP_STEP.PLAYERS,
      LOCAL_GAME_SETUP_STEP.PLACEMENT,
      LOCAL_GAME_SETUP_STEP.HANDOFF,
      LOCAL_GAME_SETUP_STEP.BATTLE,
    ]);
  });

  it('returns setup flow with difficulty for vs computer', () => {
    expect(getLocalGameSetupSteps(LOCAL_GAME_MODE.VS_COMPUTER)).toEqual([
      LOCAL_GAME_SETUP_STEP.MODE,
      LOCAL_GAME_SETUP_STEP.PLAYERS,
      LOCAL_GAME_SETUP_STEP.DIFFICULTY,
      LOCAL_GAME_SETUP_STEP.PLACEMENT,
      LOCAL_GAME_SETUP_STEP.BATTLE,
    ]);
  });

  it('keeps online selection on mode step before redirecting to lobby', () => {
    expect(getLocalGameSetupSteps(LOCAL_GAME_MODE.ONLINE)).toEqual([LOCAL_GAME_SETUP_STEP.MODE]);
  });
});
