const { spawnSync } = require('child_process');

const args = process.argv.slice(2);
const useLinuxContainer = args.includes('--linux') || process.platform !== 'linux';
const updateArg = args.find(
  (arg) => arg === '--update' || arg.startsWith('--update=') || arg.startsWith('--update-snapshots='),
);
const updateSnapshots = updateArg ? (updateArg.includes('=') ? updateArg.split('=').slice(1).join('=') : 'all') : null;

const playwrightArgs = ['playwright', 'test', '--project=chromium'];
if (updateSnapshots) {
  playwrightArgs.push(`--update-snapshots=${updateSnapshots}`);
}

if (useLinuxContainer) {
  const root = process.cwd().replace(/\\/g, '/');
  const image = 'mcr.microsoft.com/playwright:v1.66.0-noble';
  const command = `yarn install --frozen-lockfile && yarn build && yarn ${playwrightArgs.join(' ')}`;
  const result = spawnSync(
    'docker',
    ['run', '--rm', '-v', `${root}:/app`, '-v', '/app/node_modules', '-w', '/app', image, 'bash', '-c', command],
    { stdio: 'inherit' },
  );
  process.exit(result.status ?? 1);
}

const build = spawnSync('yarn', ['build'], { stdio: 'inherit', shell: true });
if (build.status !== 0) {
  process.exit(build.status ?? 1);
}

const test = spawnSync('yarn', playwrightArgs, { stdio: 'inherit', shell: true });
process.exit(test.status ?? 1);
