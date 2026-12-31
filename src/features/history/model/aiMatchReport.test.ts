import type { PlayerInfo } from '@seabattle/game-core';

import { createInitialState } from '@/widgets/battleship';
import { CELL_STATE, ply } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import { buildAiMatchReport } from './aiMatchReport';

describe('buildAiMatchReport', () => {
  it('builds valid side reports with correct human and AI fields, shots and sunk ship stats', () => {
    const state = createInitialState(['Alice']);
    const humanName = 'Alice';
    const aiName = 'computer';
    const humanEntry = state[humanName] as PlayerInfo;
    const aiEntry = state[aiName] as PlayerInfo;

    // Human shoots at human entry's target field: sink the first ship found there and add misses.
    const targetCells = humanEntry.field.flatMap((row) => row.cells).filter((cell) => cell.ship >= 0);
    const firstShipId = targetCells[0]!.ship;
    const shipCells = targetCells.filter((cell) => cell.ship === firstShipId);
    const humanQueue = [humanName, aiName];

    for (const cell of shipCells) {
      ply(cell, humanEntry, humanQueue[0]!);
    }
    for (let i = 0; i < 3; i += 1) {
      const missCell = humanEntry.field
        .flatMap((row) => row.cells)
        .find((cell) => cell.ship === -1 && cell.state === CELL_STATE.EMPTY)!;
      ply(missCell, humanEntry, humanQueue[0]!);
    }

    // AI shoots at AI entry's target field (human's own field): two misses, no kills.
    const aiTargetCells = aiEntry.field.flatMap((row) => row.cells).filter((cell) => cell.ship === -1);
    ply(aiTargetCells[0]!, aiEntry, 'computer');
    ply(aiTargetCells[1]!, aiEntry, 'computer');

    const report = buildAiMatchReport({
      clientMatchId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
      difficulty: 'medium',
      startedAt: '2026-12-30T10:00:00.000Z',
      finishedAt: '2026-12-30T10:04:00.000Z',
      result: 'win',
      youShooter: humanEntry,
      youOwnFieldSource: aiEntry,
      aiShooter: aiEntry,
      aiOwnFieldSource: humanEntry,
    });

    expect(report.you.shots).toBe(shipCells.length + 3);
    expect(report.you.hits).toBe(shipCells.length);
    expect(report.you.misses).toBe(3);
    expect(report.you.board.cells).toHaveLength(100);
    expect(report.you.board.ships).toHaveLength(10);
    // Human's own board snapshot comes from AI's entry (which stores human's placement) and must be 100% unshot by AI except AI's misses.
    expect(report.you.board.cells.filter((cell) => cell.state === 'miss')).toHaveLength(2);

    // Human sank one ship (of its size) and nothing more.
    const sunkCountsSum = report.you.shipStats.reduce((sum, item) => sum + item.count, 0);
    expect(sunkCountsSum).toBe(1);
    expect(report.you.shipStats.map((item) => item.shipSize)).toEqual([1, 2, 3, 4]);

    expect(report.ai.shots).toBe(2);
    expect(report.ai.hits).toBe(0);
    expect(report.ai.misses).toBe(2);
    expect(report.ai.shipStats.map((item) => item.shipSize)).toEqual([1, 2, 3, 4]);
    // AI's own board snapshot is AI's field: sunk ship must be marked sunk in AI's board.
    const sunkCellsOnAiBoard = report.ai.board.cells.filter((cell) => cell.state === 'sunk');
    expect(sunkCellsOnAiBoard).toHaveLength(shipCells.length);
    expect(report.ai.board.cells.some((cell) => cell.state === 'miss' && cell.auto === true)).toBe(true);
    expect(report.ai.board.ships.filter((ship) => ship.sunk)).toHaveLength(1);
  });
});
