const { spawnSync } = require('child_process');

const update = process.argv.includes('--update');
const root = process.cwd().replace(/\\/g, '/');
const image = 'mcr.microsoft.com/playwright:v1.66.0-noble';
const command = `yarn install --frozen-lockfile && yarn build && yarn playwright test --project=chromium${update ? ' --update-snapshots=all' : ''}`;

const result = spawnSync(
  'docker',
  ['run', '--rm', '-v', `${root}:/app`, '-v', '/app/node_modules', '-w', '/app', image, 'bash', '-c', command],
  { stdio: 'inherit' },
);

process.exit(result.status ?? 0);
