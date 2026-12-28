import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { prisma } from './prisma.js';

describe('prisma', () => {
  beforeEach(async () => {
    await prisma.$transaction([
      prisma.match.deleteMany(),
      prisma.game.deleteMany(),
      prisma.ratingState.deleteMany(),
      prisma.emailToken.deleteMany(),
      prisma.session.deleteMany(),
      prisma.user.deleteMany(),
    ]);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('connects to the database and performs basic CRUD', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'alice@example.com',
        passwordHash: 'hash',
        displayName: 'Alice',
      },
    });

    expect(user.email).toBe('alice@example.com');
    expect(user.displayName).toBe('Alice');
    expect(user.wins).toBe(0);
    expect(user.losses).toBe(0);

    const found = await prisma.user.findUnique({
      where: { email: 'alice@example.com' },
    });

    expect(found).not.toBeNull();
    expect(found?.displayName).toBe('Alice');
  });

  it('enforces unique constraints', async () => {
    await prisma.user.create({
      data: {
        email: 'bob@example.com',
        passwordHash: 'hash',
        displayName: 'Bob',
      },
    });

    await expect(
      prisma.user.create({
        data: {
          email: 'bob@example.com',
          passwordHash: 'hash2',
          displayName: 'Bob2',
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.user.create({
        data: {
          email: 'bob2@example.com',
          passwordHash: 'hash2',
          displayName: 'Bob',
        },
      }),
    ).rejects.toThrow();
  });

  it('does not attach the Prisma client to globalThis in production', async () => {
    const globalForPrisma = globalThis as unknown as { prisma?: typeof prisma };
    const previous = globalForPrisma.prisma;
    delete globalForPrisma.prisma;

    const originalNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    vi.resetModules();

    const { prisma: productionPrisma } = await import('./prisma.js');

    expect(productionPrisma).toBeDefined();
    expect(globalForPrisma.prisma).toBeUndefined();

    process.env.NODE_ENV = originalNodeEnv;
    if (previous) {
      globalForPrisma.prisma = previous;
    }
  });
});
