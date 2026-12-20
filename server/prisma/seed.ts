/* eslint-disable no-console */
import 'dotenv/config';
import { hash, Algorithm } from '@node-rs/argon2';

import { prisma } from '../src/prisma.js';

const DEV_PASSWORD = 'password123';

async function main() {
  const passwordHash = await hash(DEV_PASSWORD, { algorithm: Algorithm.Argon2id });

  const aliceEmail = 'alice@example.com';
  const bobEmail = 'bob@example.com';

  const existingAlice = await prisma.user.findUnique({
    where: { email: aliceEmail },
  });

  const existingBob = await prisma.user.findUnique({
    where: { email: bobEmail },
  });

  if (existingAlice && existingBob) {
    console.info('Development users already exist');
    await prisma.$disconnect();
    return;
  }

  if (!existingAlice) {
    await prisma.user.create({
      data: {
        email: aliceEmail,
        passwordHash,
        displayName: 'Alice',
        emailVerifiedAt: new Date(),
      },
    });
    console.info(`Created Alice (${aliceEmail} / ${DEV_PASSWORD})`);
  }

  if (!existingBob) {
    await prisma.user.create({
      data: {
        email: bobEmail,
        passwordHash,
        displayName: 'Bob',
        emailVerifiedAt: new Date(),
      },
    });
    console.info(`Created Bob (${bobEmail} / ${DEV_PASSWORD})`);
  }

  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error('Error creating development users:', error);
  await prisma.$disconnect();
  process.exit(1);
});
