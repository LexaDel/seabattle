import { defineRailway, github, postgres, preserve, project, service } from 'railway/iac';

export default defineRailway(() => {
  const server = service('server', {
    source: github('LexaDel/seabattle'),
    variables: {
      ACCESS_TOKEN_TTL_SECONDS: preserve(),
      API_VERSION: preserve(),
      APP_URL: preserve(),
      CLIENT_ORIGIN: preserve(),
      DATABASE_URL: preserve(),
      JWT_ACCESS_SECRET: preserve(),
      JWT_REFRESH_SECRET: preserve(),
      LOG_LEVEL: preserve(),
      MAIL_API_KEY: preserve(),
      MAIL_FROM: preserve(),
      MAIL_PROVIDER: preserve(),
      NODE_ENV: preserve(),
      REFRESH_TOKEN_TTL_DAYS: preserve(),
    },
    build: {
      builder: 'DOCKERFILE',
      dockerfilePath: 'server/Dockerfile',
      buildCommand: null,
      watchPatterns: ['server/**', 'packages/game-core/**', 'packages/game-protocol/**', 'package.json', 'yarn.lock'],
    },
    deploy: {
      startCommand: 'node server/dist/index.js',
      preDeployCommand: ['yarn workspace @seabattle/server db:deploy'],
      healthcheckPath: '/api/v1/health',
      healthcheckTimeout: 300,
    },
  });

  const database = postgres('Postgres');

  return project('seabattle', {
    resources: [server, database],
  });
});
