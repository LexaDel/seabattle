import { prisma } from '../src/prisma.js';

async function createDevUsers() {
  const aliceEmail = 'alice@example.com';
  const bobEmail = 'bob@example.com';
  const passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$...'; // Placeholder for argon2 hash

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
          passwordHash,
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
          passwordHash,
          displayName: 'Bob',
          emailVerifiedAt: new Date(),
        },
      });
      console.log('Created Bob user');
    }

    console.log('Development users created successfully');
  } catch (error) {
    console.error('Error creating development users:', error);
  }
}

createDevUsers();