import { PrismaClient } from './generated/prisma/client.js';

const prisma = new PrismaClient();

async function main() {
  const aliceEmail = 'alice@example.com';
  const bobEmail = 'bob@example.com';

  try {
    // Check if users already exist
    const existingAlice = await prisma.user.findUnique({
      where: { email: aliceEmail },
    });
    
    const existingBob = await prisma.user.findUnique({
      where: { email: bobEmail },
    });

    if (existingAlice && existingBob) {
      console.log('Development users already exist');
      return;
    }

    // Create Alice
    if (!existingAlice) {
      await prisma.user.create({
        data: {
          email: aliceEmail,
          passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$...',
          displayName: 'Alice',
          emailVerifiedAt: new Date(),
        },
      });
      console.log('Created Alice user');
    }

    // Create Bob
    if (!existingBob) {
      await prisma.user.create({
        data: {
          email: bobEmail,
          passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$...',
          displayName: 'Bob',
          emailVerifiedAt: new Date(),
        },
      });
      console.log('Created Bob user');
    }

    console.log('Development users created successfully');
  } catch (error) {
    console.error('Error creating development users:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();