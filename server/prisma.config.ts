import { defineConfig } from 'prisma/config';

const url = process.env.DATABASE_URL ?? 'postgresql://seabattle:seabattle@localhost:5432/seabattle';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url,
  },
});
