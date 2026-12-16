# seabattle

It's project for fun and improve skills

## Scripts

- `yarn start` — start the development server.
- `yarn build` — build the production bundle.
- `yarn test` — run unit tests.
- `yarn test:coverage` — run unit tests with a coverage report.
- `yarn test:visual` — build the app and run Playwright visual regression tests.
- `yarn test:visual:update` — update Playwright screenshots for the current OS.
- `yarn lint`, `yarn typecheck`, `yarn format:check` — run quality checks.

CI publishes the coverage report as a workflow summary, an artifact, and a pull request comment with the coverage delta against the latest `master` baseline.

## Visual tests

Visual regression tests live in `e2e/visual` and use Playwright.

- `yarn test:visual` — build the app and run tests for the current OS.
- `yarn test:visual:update` — update screenshots for the current OS.
- `yarn test:visual:report` — open the last HTML report.

Snapshots are stored per platform next to the tests in `e2e/visual/app.visual.spec.ts-snapshots`, so a Windows run uses `*-win32.png`, and a Linux run uses `*-linux.png`.

CI runs visual tests in `mcr.microsoft.com/playwright:v1.66.0-noble` and compares Linux snapshots. To update them from Windows, build the app and run the same container (PowerShell):

```powershell
yarn build
docker run --rm --user root -v "${PWD}:/work" -w /work -e CI=true `
  mcr.microsoft.com/playwright:v1.66.0-noble `
  node node_modules/@playwright/test/cli.js test --update-snapshots
```

Remove `--update-snapshots` to verify the Linux snapshots locally without changing them.
