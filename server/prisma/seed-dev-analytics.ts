/* eslint-disable no-console */
/**
 * Development-only seed for match history (online + AI + legacy backfill) and Elo leaderboard.
 * Never runs against non-local DATABASE_URL hosts. Safe to re-run: previously seeded rows are removed
 * by deterministic ID prefix and simulated users' online counters / ratings are rewritten from scratch.
 */
import 'dotenv/config';
import { Algorithm, hash } from '@node-rs/argon2';

import type { Prisma } from '../src/generated/prisma/client.js';

import { prisma } from '../src/prisma.js';
import { liveMatchSideSchema, matchBoardSnapshotSchema } from '../src/services/game/liveMatch.js';
import { INITIAL_RATING, calculateRatingDeltas } from '../src/services/rating/rating.js';

const DEV_PASSWORD = 'password123';
const SEED_ID_PREFIX = 'de710000-';
const ONLINE_MATCHES_COUNT = 3200;
const BOT_COUNT = 127;
const FLEET_SIZES = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1] as const;
const FULL_SUNK_COUNTS: Record<number, number> = { 1: 4, 2: 3, 3: 2, 4: 1 };

interface Rng {
  next: () => number;
  int: (min: number, max: number) => number;
  chance: (p: number) => boolean;
  pick: <T>(items: readonly T[]) => T;
  shuffle: <T>(items: readonly T[]) => T[];
}

function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    chance: (p) => next() < p,
    pick: (items) => {
      if (items.length === 0) throw new Error('rng.pick called on empty array');
      return items[Math.floor(next() * items.length)];
    },
    shuffle: (items) => {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

interface SeedUser {
  id: string;
  email: string;
  displayName: string;
}

interface RankedPoolUser extends SeedUser {
  skill: number;
}

type BoardSnapshot = ReturnType<typeof matchBoardSnapshotSchema.parse>;
type SideData = ReturnType<typeof liveMatchSideSchema.parse>;

interface BuildCollector {
  games: Prisma.GameCreateManyInput[];
  matches: Prisma.MatchCreateManyInput[];
  participants: Prisma.MatchParticipantCreateManyInput[];
  shipStats: Prisma.MatchShipStatCreateManyInput[];
  snapshots: Prisma.MatchBoardSnapshotCreateManyInput[];
  ratingChanges: Prisma.RatingChangeCreateManyInput[];
}

function assertLocalDatabase(): string {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL is not set');

  const url = new URL(raw);
  const allowedHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
  if (!allowedHosts.has(url.hostname)) {
    throw new Error(
      `Refusing to seed analytics: DATABASE_URL host "${url.hostname}" is not local (expected localhost/127.0.0.1)`,
    );
  }

  return `${url.hostname}:${url.port || '5432'}${url.pathname}`;
}

function seedId(sequence: number): string {
  return `${SEED_ID_PREFIX}0000-4000-8000-${sequence.toString(16).padStart(12, '0')}`;
}

function aiClientMatchId(sequence: number): string {
  return `${SEED_ID_PREFIX}0000-4000-8001-${sequence.toString(16).padStart(12, '0')}`;
}

function hullCellsOf(counts: Record<number, number>): number {
  return counts[1] * 1 + counts[2] * 2 + counts[3] * 3 + counts[4] * 4;
}

function randomSunkCounts(rng: Rng, minShips: number, maxShips: number): Record<number, number> {
  const sizes = rng.shuffle(FLEET_SIZES).slice(0, rng.int(minShips, maxShips));
  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const size of sizes) counts[size] += 1;
  return counts;
}

function partialHits(rng: Rng, counts: Record<number, number>): number {
  const sunk = hullCellsOf(counts);
  const remaining = 20 - sunk;
  return sunk + rng.int(0, Math.min(6, remaining));
}

function toShipStatList(counts: Record<number, number>) {
  return [1, 2, 3, 4].map((shipSize) => ({ shipSize, count: counts[shipSize] ?? 0 }));
}

function placeFleet(rng: Rng): Array<{ id: number; size: number; cells: Array<{ x: number; y: number }> }> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const occupied = new Set<string>();
    const ships: Array<{ id: number; size: number; cells: Array<{ x: number; y: number }> }> = [];
    let ok = true;

    for (let i = 0; i < FLEET_SIZES.length; i += 1) {
      const size = FLEET_SIZES[i];
      let placed = false;

      for (let tries = 0; tries < 250 && !placed; tries += 1) {
        const horizontal = rng.chance(0.5);
        const x = rng.int(0, horizontal ? 10 - size : 9);
        const y = rng.int(0, horizontal ? 9 : 10 - size);
        const cells = Array.from({ length: size }, (_, k) => ({
          x: x + (horizontal ? k : 0),
          y: y + (horizontal ? 0 : k),
        }));

        const touchesExisting = cells.some((cell) => {
          for (let dx = -1; dx <= 1; dx += 1) {
            for (let dy = -1; dy <= 1; dy += 1) {
              if (occupied.has(`${cell.x + dx}:${cell.y + dy}`)) return true;
            }
          }
          return false;
        });

        if (!touchesExisting) {
          for (const cell of cells) occupied.add(`${cell.x}:${cell.y}`);
          ships.push({ id: i, size, cells });
          placed = true;
        }
      }

      if (!placed) {
        ok = false;
        break;
      }
    }

    if (ok) return ships;
  }

  throw new Error('Failed to place fleet');
}

function buildBoardSnapshot(
  rng: Rng,
  sunkByShooter: Record<number, number>,
  shooterHits: number,
  shooterMisses: number,
): BoardSnapshot {
  const placedShips = placeFleet(rng);
  const sunkIds = new Set<number>();

  for (const size of [1, 2, 3, 4]) {
    const candidates = rng.shuffle(placedShips.filter((ship) => ship.size === size));
    for (const ship of candidates.slice(0, sunkByShooter[size] ?? 0)) {
      sunkIds.add(ship.id);
    }
  }

  const shipIdByKey = new Map<string, number>();
  const sunkKeys = new Set<string>();
  const survivingCells: Array<{ key: string; shipId: number }> = [];

  for (const ship of placedShips) {
    for (const cell of ship.cells) {
      const key = `${cell.x}:${cell.y}`;
      shipIdByKey.set(key, ship.id);
      if (sunkIds.has(ship.id)) sunkKeys.add(key);
      else survivingCells.push({ key, shipId: ship.id });
    }
  }

  const extraHits = shooterHits - hullCellsOf(sunkByShooter);
  if (extraHits < 0 || extraHits > survivingCells.length) {
    throw new Error(`Inconsistent shooterHits=${shooterHits} for sunk=${sunkByShooter}`);
  }

  const hitKeys = new Set(
    rng
      .shuffle(survivingCells)
      .slice(0, extraHits)
      .map((c) => c.key),
  );
  const waterKeys = Array.from({ length: 100 }, (_, i) => `${Math.floor(i / 10)}:${i % 10}`).filter(
    (key) => !shipIdByKey.has(key),
  );
  if (shooterMisses > waterKeys.length) {
    throw new Error(`shooterMisses=${shooterMisses} exceeds water cells`);
  }
  const missKeys = new Set(rng.shuffle(waterKeys).slice(0, shooterMisses));

  const cells: BoardSnapshot['cells'] = [];
  for (let x = 0; x < 10; x += 1) {
    for (let y = 0; y < 10; y += 1) {
      const key = `${x}:${y}`;
      let state: 'empty' | 'miss' | 'hit' | 'sunk' = 'empty';
      if (sunkKeys.has(key)) state = 'sunk';
      else if (hitKeys.has(key)) state = 'hit';
      else if (missKeys.has(key)) state = 'miss';

      cells.push({
        x,
        y,
        state,
        shipId: shipIdByKey.get(key) ?? null,
      });
    }
  }

  const ships = placedShips.map((ship) => ({
    id: ship.id,
    size: ship.size,
    sunk: sunkIds.has(ship.id),
    cells: ship.cells.map(({ x, y }) => ({ x, y })),
  }));

  return matchBoardSnapshotSchema.parse({ version: 1, fieldSize: 10, cells, ships });
}

function buildSideData(
  rng: Rng,
  ownBoard: BoardSnapshot,
  sunkByShooter: Record<number, number>,
  hits: number,
  misses: number,
): SideData {
  return liveMatchSideSchema.parse({
    shots: hits + misses,
    hits,
    misses,
    shipStats: toShipStatList(sunkByShooter),
    board: ownBoard,
  });
}

function buildOnlineSides(
  rng: Rng,
  winnerIsP1: boolean,
  status: 'FINISHED' | 'FORFEITED',
): { p1: SideData; p2: SideData } {
  const winnerSunk = status === 'FINISHED' ? { ...FULL_SUNK_COUNTS } : randomSunkCounts(rng, 2, 9);
  const loserSunk = status === 'FINISHED' ? randomSunkCounts(rng, 0, 8) : randomSunkCounts(rng, 0, 7);

  let winnerHits = status === 'FINISHED' ? 20 : partialHits(rng, winnerSunk);
  let winnerMisses = rng.int(6, 45);
  let loserHits = partialHits(rng, loserSunk);
  let loserMisses = rng.int(8, 45);
  let effectiveLoserSunk = loserSunk;

  if (status === 'FORFEITED' && rng.chance(0.06)) {
    // Some early surrenders with 0 shots -> accuracy = null with hasShots = true.
    loserHits = 0;
    loserMisses = 0;
    effectiveLoserSunk = { 1: 0, 2: 0, 3: 0, 4: 0 };
    if (winnerHits < 4) winnerHits = 4;
    winnerMisses = rng.int(2, 15);
  }

  // Board of player X contains the damage dealt TO X by their opponent.
  const p1OwnBoard = winnerIsP1
    ? buildBoardSnapshot(rng, effectiveLoserSunk, loserHits, loserMisses)
    : buildBoardSnapshot(rng, winnerSunk, winnerHits, winnerMisses);
  const p2OwnBoard = winnerIsP1
    ? buildBoardSnapshot(rng, winnerSunk, winnerHits, winnerMisses)
    : buildBoardSnapshot(rng, effectiveLoserSunk, loserHits, loserMisses);

  const p1SunkByShooter = winnerIsP1 ? winnerSunk : effectiveLoserSunk;
  const p1Hits = winnerIsP1 ? winnerHits : loserHits;
  const p1Misses = winnerIsP1 ? winnerMisses : loserMisses;
  const p2SunkByShooter = winnerIsP1 ? effectiveLoserSunk : winnerSunk;
  const p2Hits = winnerIsP1 ? loserHits : winnerHits;
  const p2Misses = winnerIsP1 ? loserMisses : winnerMisses;

  return {
    p1: buildSideData(rng, p1OwnBoard, p1SunkByShooter, p1Hits, p1Misses),
    p2: buildSideData(rng, p2OwnBoard, p2SunkByShooter, p2Hits, p2Misses),
  };
}

function buildAiSides(
  rng: Rng,
  humanWon: boolean,
  difficulty: 'easy' | 'medium' | 'hard',
): { human: SideData; ai: SideData } {
  const humanMaxK = humanWon ? 10 : difficulty === 'hard' ? 5 : 7;
  const humanSunk = humanWon ? { ...FULL_SUNK_COUNTS } : randomSunkCounts(rng, Math.max(1, humanMaxK - 3), humanMaxK);
  const aiSunk = !humanWon ? { ...FULL_SUNK_COUNTS } : randomSunkCounts(rng, 0, 8);

  const humanHits = humanWon ? 20 : partialHits(rng, humanSunk);
  const humanMisses =
    difficulty === 'easy' ? rng.int(12, 32) : difficulty === 'medium' ? rng.int(10, 28) : rng.int(8, 24);
  const aiHits = !humanWon ? 20 : partialHits(rng, aiSunk);
  const aiMisses = rng.int(10, 42);

  // aiSide.board is the AI's own board: it contains damage dealt by the human.
  const aiOwnBoard = buildBoardSnapshot(rng, humanSunk, humanHits, humanMisses);
  // human.board is the human's own board: it contains damage dealt by the AI.
  const humanOwnBoard = buildBoardSnapshot(rng, aiSunk, aiHits, aiMisses);

  return {
    human: buildSideData(rng, humanOwnBoard, humanSunk, humanHits, humanMisses),
    ai: buildSideData(rng, aiOwnBoard, aiSunk, aiHits, aiMisses),
  };
}

function getLeaderboardRank(userId: string, ratings: Map<string, number>): number {
  const myRating = ratings.get(userId) ?? INITIAL_RATING;
  let rank = 1;
  for (const [otherId, rating] of ratings.entries()) {
    if (rating > myRating || (rating === myRating && otherId < userId)) rank += 1;
  }
  return rank;
}

async function insertInChunks<T>(
  items: readonly T[],
  size: number,
  fn: (chunk: T[]) => Promise<unknown>,
): Promise<void> {
  for (let i = 0; i < items.length; i += size) {
    await fn(items.slice(i, i + size));
  }
}

async function ensureSeedUser(
  input: { email: string; displayName: string; passwordHash: string },
  takenNames: Set<string>,
): Promise<SeedUser> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, email: true, displayName: true },
  });

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { passwordHash: input.passwordHash, emailVerifiedAt: new Date() },
    });
    takenNames.add(existing.displayName);
    return existing;
  }

  let displayName = input.displayName;
  let suffix = 2;
  while (takenNames.has(displayName)) {
    displayName = `${input.displayName}_${suffix}`;
    suffix += 1;
  }
  takenNames.add(displayName);

  return prisma.user.create({
    data: {
      email: input.email,
      passwordHash: input.passwordHash,
      displayName,
      emailVerifiedAt: new Date(),
    },
    select: { id: true, email: true, displayName: true },
  });
}

function botDisplayNames(): string[] {
  const curated = [
    'Адмирал_Х',
    'Морской_Волк',
    'Капитан_Немо',
    'Боцман',
    'Штурман',
    'Мичман',
    'Юнга',
    'Лоцман',
    'Гардемарин',
    'Кок',
    'Боцман_Дальнего_Плавания_Северного_Флота',
    'Сигнальщик',
    'Радист',
    'Кочегар',
    'Шкипер',
    'Капитан_Блек',
    'Морской_Дьявол',
    'Тихий_Океан',
    'Северный_Ветер',
    'Чёрная_Борода',
    'Captain_Nemo_2',
    'SeaWolf',
    'NorthWind',
    'DeepDiver',
    'StormRider',
    'BlueLagoon',
    'IronHull',
    'SilentTide',
  ];
  const out = [...curated];
  for (let i = out.length + 1; i <= BOT_COUNT; i += 1) {
    out.push(`Капитан_Флот_${String(i).padStart(3, '0')}`);
  }
  return out;
}

async function main() {
  const dbLabel = assertLocalDatabase();
  console.log(
    `Seeding local development history & rating into ${dbLabel} (password for all seed accounts: ${DEV_PASSWORD})`,
  );

  const t0 = Date.now();
  const rng = createRng(20261230);
  const passwordHash = await hash(DEV_PASSWORD, { algorithm: Algorithm.Argon2id });

  const deletedMatches = await prisma.match.deleteMany({ where: { id: { startsWith: SEED_ID_PREFIX } } });
  await prisma.game.deleteMany({ where: { id: { startsWith: SEED_ID_PREFIX } } });
  if (deletedMatches.count > 0) {
    console.log(`Removed ${deletedMatches.count} previously seeded matches before re-seeding`);
  }

  const existingUsers = await prisma.user.findMany({ select: { displayName: true } });
  const takenNames = new Set(existingUsers.map((u) => u.displayName));

  const alice = await ensureSeedUser({ email: 'alice@example.com', displayName: 'Alice', passwordHash }, takenNames);
  const bob = await ensureSeedUser({ email: 'bob@example.com', displayName: 'Bob', passwordHash }, takenNames);
  const outsideUser = await ensureSeedUser(
    { email: 'outside100@example.com', displayName: 'OutsideTop100', passwordHash },
    takenNames,
  );
  const unrankedUser = await ensureSeedUser(
    { email: 'unranked-ai@example.com', displayName: 'DevUnrankedAI', passwordHash },
    takenNames,
  );

  const bots: SeedUser[] = [];
  const names = botDisplayNames();
  for (let i = 0; i < BOT_COUNT; i += 1) {
    bots.push(
      await ensureSeedUser(
        { email: `dev-rating-bot-${i + 1}@example.com`, displayName: names[i], passwordHash },
        takenNames,
      ),
    );
  }

  const pool: RankedPoolUser[] = [
    { ...alice, skill: 1760 },
    { ...bob, skill: 1370 },
    { ...outsideUser, skill: 980 },
    ...bots.map((user) => ({ ...user, skill: rng.int(780, 1680) })),
  ];

  // Clear rating state only for pool participants and unranked dev account; other users are untouched.
  const poolUserIds = pool.map((u) => u.id);
  await prisma.ratingChange.deleteMany({ where: { userId: { in: [...poolUserIds, unrankedUser.id] } } });
  await prisma.ratingState.deleteMany({ where: { userId: { in: [...poolUserIds, unrankedUser.id] } } });

  const collector: BuildCollector = {
    games: [],
    matches: [],
    participants: [],
    shipStats: [],
    snapshots: [],
    ratingChanges: [],
  };

  const ratings = new Map<string, number>(pool.map((u) => [u.id, INITIAL_RATING]));
  const onlineWins = new Map<string, number>(pool.map((u) => [u.id, 0]));
  const onlineLosses = new Map<string, number>(pool.map((u) => [u.id, 0]));

  let gameSeq = 1;
  let matchSeq = 1_000_000;

  const pushOnlineMatch = (params: {
    p1: SeedUser;
    p2: SeedUser;
    winnerId: string;
    status: 'FINISHED' | 'FORFEITED';
    finishedAt: Date;
    source: 'LIVE' | 'BACKFILL';
  }) => {
    const { p1, p2, winnerId, status, finishedAt, source } = params;
    const currentGameSeq = gameSeq++;
    const gameId = seedId(currentGameSeq);
    const matchId = seedId(matchSeq++);
    const isRated = source === 'LIVE';
    const durationSec = source === 'BACKFILL' ? null : status === 'FINISHED' ? rng.int(240, 1050) : rng.int(45, 520);
    const startedAt =
      source === 'BACKFILL'
        ? rng.chance(0.5)
          ? null
          : new Date(finishedAt.getTime() - 600_000)
        : new Date(finishedAt.getTime() - durationSec * 1000);
    const realDurationSec =
      source === 'BACKFILL' && startedAt !== null
        ? Math.floor((finishedAt.getTime() - startedAt.getTime()) / 1000)
        : durationSec;

    collector.games.push({
      id: gameId,
      roomCode: `D${currentGameSeq.toString(16).toUpperCase().padStart(7, '0')}`,
      player1Id: p1.id,
      player2Id: p2.id,
      winnerId,
      status,
      startedAt,
      finishedAt,
    });

    let p1Rating: { before: number; delta: number; after: number } | null = null;
    let p2Rating: { before: number; delta: number; after: number } | null = null;

    if (isRated) {
      const r1Before = ratings.get(p1.id) ?? INITIAL_RATING;
      const r2Before = ratings.get(p2.id) ?? INITIAL_RATING;
      const { winnerDelta, loserDelta } = calculateRatingDeltas(
        winnerId === p1.id ? r1Before : r2Before,
        winnerId === p1.id ? r2Before : r1Before,
      );
      const d1 = winnerId === p1.id ? winnerDelta : loserDelta;
      const d2 = winnerId === p1.id ? loserDelta : winnerDelta;
      p1Rating = { before: r1Before, delta: d1, after: r1Before + d1 };
      p2Rating = { before: r2Before, delta: d2, after: r2Before + d2 };
      ratings.set(p1.id, p1Rating.after);
      ratings.set(p2.id, p2Rating.after);

      onlineWins.set(winnerId, (onlineWins.get(winnerId) ?? 0) + 1);
      const loserId = winnerId === p1.id ? p2.id : p1.id;
      onlineLosses.set(loserId, (onlineLosses.get(loserId) ?? 0) + 1);

      collector.ratingChanges.push(
        { matchId, userId: p1.id, before: r1Before, delta: d1, after: p1Rating.after, createdAt: finishedAt },
        { matchId, userId: p2.id, before: r2Before, delta: d2, after: p2Rating.after, createdAt: finishedAt },
      );
    }

    const sides = isRated ? buildOnlineSides(rng, winnerId === p1.id, status) : { p1: null, p2: null };

    collector.matches.push({
      id: matchId,
      gameId,
      clientMatchId: null,
      mode: 'ONLINE',
      status,
      startedAt,
      finishedAt,
      durationSec: realDurationSec,
      dataVersion: 1,
      source,
      createdAt: finishedAt,
      updatedAt: finishedAt,
    });

    const makeParticipant = (
      user: SeedUser,
      side: 'PLAYER1' | 'PLAYER2',
      sideData: SideData | null,
      rating: { before: number; delta: number; after: number } | null,
    ): string => {
      const result = user.id === winnerId ? 'WIN' : 'LOSS';
      collector.participants.push({
        matchId,
        userId: user.id,
        side,
        result,
        shots: sideData?.shots ?? null,
        hits: sideData?.hits ?? null,
        misses: sideData?.misses ?? null,
        ratingEligible: isRated,
        ratingBefore: rating?.before ?? null,
        ratingAfter: rating?.after ?? null,
        ratingDelta: rating?.delta ?? null,
        finishedAt,
        hasShots: sideData !== null,
        hasShipStats: sideData !== null,
        hasBoards: sideData !== null,
        hasRating: rating !== null,
      });

      if (sideData) {
        for (const stat of sideData.shipStats) {
          collector.shipStats.push({ matchId, userId: user.id, shipSize: stat.shipSize, count: stat.count });
        }
        collector.snapshots.push({
          matchId,
          userId: user.id,
          fieldOwnerSide: side,
          schemaVersion: 1,
          board: sideData.board as unknown as Prisma.InputJsonValue,
          createdAt: finishedAt,
        });
      }
      return matchId;
    };

    makeParticipant(p1, 'PLAYER1', sides.p1, p1Rating);
    makeParticipant(p2, 'PLAYER2', sides.p2, p2Rating);
    return matchId;
  };

  // 1. Main online LIVE schedule over the last 30 days, applied in chronological order for Elo.
  const nowMs = Date.now();
  const startWindowMs = nowMs - 30 * 24 * 3600 * 1000;
  const endWindowMs = nowMs - 2 * 3600 * 1000;
  const stepMs = (endWindowMs - startWindowMs) / ONLINE_MATCHES_COUNT;
  let previousFinishedMs = startWindowMs;

  for (let i = 0; i < ONLINE_MATCHES_COUNT; i += 1) {
    const finishedMs = Math.min(
      endWindowMs,
      Math.max(previousFinishedMs + 1000, Math.floor(startWindowMs + i * stepMs + rng.next() * stepMs * 0.8)),
    );
    previousFinishedMs = finishedMs;

    const p1 = rng.pick(pool);
    let p2: RankedPoolUser;
    if (rng.chance(0.55)) {
      const near = pool.filter((candidate) => candidate.id !== p1.id && Math.abs(candidate.skill - p1.skill) <= 240);
      p2 = near.length > 0 ? rng.pick(near) : rng.pick(pool);
    } else {
      p2 = rng.pick(pool);
    }
    if (p2.id === p1.id) continue;

    const p1WinProb = 1 / (1 + 10 ** ((p2.skill - p1.skill) / 300));
    const winnerId = rng.chance(p1WinProb) ? p1.id : p2.id;
    const status = rng.chance(0.08) ? 'FORFEITED' : 'FINISHED';

    pushOnlineMatch({
      p1,
      p2,
      winnerId,
      status,
      finishedAt: new Date(finishedMs),
      source: 'LIVE',
    });
  }

  // 2. Guarantee OutsideTop100 sits outside top-100 (losses only decrease rating, others rise or stay).
  const outsideOpponents = pool.filter((u) => u.id !== outsideUser.id);
  let extraAttempts = 0;
  let extraTimeMs = endWindowMs;
  while (getLeaderboardRank(outsideUser.id, ratings) <= 100 && extraAttempts < 600) {
    const opponent = rng.pick(outsideOpponents);
    const outsideIsP1 = extraAttempts % 2 === 0;
    extraTimeMs = Math.min(nowMs - 60_000, Math.max(extraTimeMs + 1000, endWindowMs + (extraAttempts + 1) * 30_000));
    pushOnlineMatch({
      p1: outsideIsP1 ? outsideUser : opponent,
      p2: outsideIsP1 ? opponent : outsideUser,
      winnerId: opponent.id,
      status: 'FINISHED',
      finishedAt: new Date(extraTimeMs),
      source: 'LIVE',
    });
    extraAttempts += 1;
  }

  // 3. Legacy BACKFILL rows for Alice and Bob (no shots/boards/rating and no users.wins/losses increments).
  for (const [index, user] of [alice, bob].entries()) {
    const other = index === 0 ? bob : alice;
    for (let j = 0; j < 5; j += 1) {
      const userWon = j % 2 === 0;
      pushOnlineMatch({
        p1: userWon ? user : other,
        p2: userWon ? other : user,
        winnerId: user.id,
        status: 'FINISHED',
        finishedAt: new Date(nowMs - (40 + j * 6) * 24 * 3600 * 1000),
        source: 'BACKFILL',
      });
    }
  }

  // 4. AI training matches (neranked: mode AI, clientMatchId, aiSide, one human participant, no RatingState).
  let aiSeq = 1;
  const pushAiMatch = (user: SeedUser, finishedAt: Date, forcedDifficulty?: 'easy' | 'medium' | 'hard') => {
    const difficulty = forcedDifficulty ?? rng.pick(['easy', 'medium', 'hard'] as const);
    const winProb = difficulty === 'easy' ? 0.78 : difficulty === 'medium' ? 0.62 : 0.44;
    const humanWon = rng.chance(winProb);
    const sides = buildAiSides(rng, humanWon, difficulty);
    const matchId = seedId(matchSeq++);
    const durationSec = rng.int(200, 900);
    const startedAt = new Date(finishedAt.getTime() - durationSec * 1000);

    collector.matches.push({
      id: matchId,
      gameId: null,
      clientMatchId: aiClientMatchId(aiSeq++),
      mode: 'AI',
      status: 'FINISHED',
      startedAt,
      finishedAt,
      durationSec,
      dataVersion: 1,
      source: 'LIVE',
      aiDifficulty: difficulty,
      aiSide: sides.ai as unknown as Prisma.InputJsonValue,
      createdAt: finishedAt,
      updatedAt: finishedAt,
    });

    collector.participants.push({
      matchId,
      userId: user.id,
      side: 'PLAYER1',
      result: humanWon ? 'WIN' : 'LOSS',
      shots: sides.human.shots,
      hits: sides.human.hits,
      misses: sides.human.misses,
      ratingEligible: false,
      ratingBefore: null,
      ratingAfter: null,
      ratingDelta: null,
      finishedAt,
      hasShots: true,
      hasShipStats: true,
      hasBoards: true,
      hasRating: false,
    });

    for (const stat of sides.human.shipStats) {
      collector.shipStats.push({ matchId, userId: user.id, shipSize: stat.shipSize, count: stat.count });
    }
    collector.snapshots.push({
      matchId,
      userId: user.id,
      fieldOwnerSide: 'PLAYER1',
      schemaVersion: 1,
      board: sides.human.board as unknown as Prisma.InputJsonValue,
      createdAt: finishedAt,
    });
  };

  const spreadAiForUser = (user: SeedUser, count: number, days: number) => {
    for (let i = 0; i < count; i += 1) {
      const ageMs = ((i + rng.next() * 0.9) / count) * days * 24 * 3600 * 1000;
      const finishedAt = new Date(Math.min(nowMs - 60_000, nowMs - Math.max(120_000, ageMs)));
      pushAiMatch(user, finishedAt);
    }
  };

  spreadAiForUser(alice, 45, 25);
  spreadAiForUser(bob, 25, 20);
  spreadAiForUser(unrankedUser, 18, 14);
  for (const bot of bots.slice(0, 30)) {
    spreadAiForUser(bot, rng.int(2, 5), 20);
  }

  console.log('Inserting seed rows in batches...');
  await insertInChunks(collector.games, 500, (chunk) => prisma.game.createMany({ data: chunk }));
  await insertInChunks(collector.matches, 400, (chunk) => prisma.match.createMany({ data: chunk }));
  await insertInChunks(collector.participants, 1000, (chunk) => prisma.matchParticipant.createMany({ data: chunk }));
  await insertInChunks(collector.shipStats, 2000, (chunk) => prisma.matchShipStat.createMany({ data: chunk }));
  await insertInChunks(collector.snapshots, 350, (chunk) => prisma.matchBoardSnapshot.createMany({ data: chunk }));
  await insertInChunks(collector.ratingChanges, 2000, (chunk) => prisma.ratingChange.createMany({ data: chunk }));

  await prisma.ratingState.createMany({
    data: poolUserIds.map((userId) => ({ userId, rating: ratings.get(userId) ?? INITIAL_RATING })),
  });

  for (let i = 0; i < pool.length; i += 25) {
    const batch = pool.slice(i, i + 25);
    await Promise.all(
      batch.map((user) =>
        prisma.user.update({
          where: { id: user.id },
          data: {
            wins: onlineWins.get(user.id) ?? 0,
            losses: onlineLosses.get(user.id) ?? 0,
          },
        }),
      ),
    );
  }
  await prisma.user.update({ where: { id: unrankedUser.id }, data: { wins: 0, losses: 0 } });

  const sortedByRank = [...pool].toSorted((a, b) => {
    const ra = ratings.get(a.id) ?? 0;
    const rb = ratings.get(b.id) ?? 0;
    if (rb !== ra) return rb - ra;
    return a.id.localeCompare(b.id);
  });
  const rankOf = (userId: string) => sortedByRank.findIndex((u) => u.id === userId) + 1;

  const [aliceHistoryTotal, bobHistoryTotal, unrankedHistoryTotal, ratingStatesCount] = await Promise.all([
    prisma.matchParticipant.count({ where: { userId: alice.id } }),
    prisma.matchParticipant.count({ where: { userId: bob.id } }),
    prisma.matchParticipant.count({ where: { userId: unrankedUser.id } }),
    prisma.ratingState.count(),
  ]);
  const ratingValues = [...ratings.values()];
  const minRating = Math.min(...ratingValues);
  const maxRating = Math.max(...ratingValues);

  console.log(`\nDone in ${((Date.now() - t0) / 1000).toFixed(1)}s.`);
  console.log(
    `Ranked users: ${ratingStatesCount} (leaderboard pages at limit=100: ${Math.ceil(ratingStatesCount / 100)})`,
  );
  console.log(
    `Matches inserted: ${collector.matches.length} (online LIVE + legacy BACKFILL + AI), rating range: ${minRating}..${maxRating}`,
  );
  console.log(`\nTest accounts (password: ${DEV_PASSWORD}):`);
  console.log(
    `- Alice (${alice.email}): rank #${rankOf(alice.id)} / ${ratingStatesCount}, rating ${ratings.get(alice.id)}, history items ${aliceHistoryTotal}`,
  );
  console.log(
    `- Bob (${bob.email}): rank #${rankOf(bob.id)} / ${ratingStatesCount}, rating ${ratings.get(bob.id)}, history items ${bobHistoryTotal}`,
  );
  console.log(
    `- Outside top-100 (${outsideUser.email}): rank #${rankOf(outsideUser.id)} / ${ratingStatesCount}, rating ${ratings.get(outsideUser.id)}`,
  );
  console.log(
    `- Unranked AI-only (${unrankedUser.email}): ranked=false (no RatingState), AI history items ${unrankedHistoryTotal}`,
  );
}

main()
  .catch((error) => {
    console.error('Seed dev analytics failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
