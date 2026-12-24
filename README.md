# seabattle

It's project for fun and improve skills

## Scripts

- `yarn start` — start the development server.
- `yarn build` — build the production bundle.
- `yarn test` — run unit tests.
- `yarn test:coverage` — run unit tests with a coverage report.
- `yarn test:e2e` — build the app and run Playwright end-to-end tests.
- `yarn test:visual` — build the app and run Playwright visual regression tests.
- `yarn test:visual:update` — update Playwright Linux screenshots.
- `yarn lint`, `yarn typecheck`, `yarn format:check` — run quality checks.

## Development Setup

To set up development users for testing online multiplayer features, you can:

1. Run `yarn server:dev` to start the dev server
2. Create two test users manually via the registration form:
   - Email: `alice@example.com`, Password: `password123`
   - Email: `bob@example.com`, Password: `password123`
3. Verify their emails in the database by setting `emailVerifiedAt` to a valid date

Alternatively, you can add the following users directly to your database:
```sql
INSERT INTO users (id, email, password_hash, display_name, email_verified_at, wins, losses, created_at)
VALUES 
  ('alice-id', 'alice@example.com', '$argon2id$v=19$m=65536,t=3,p=4$...', 'Alice', NOW(), 0, 0, NOW()),
  ('bob-id', 'bob@example.com', '$argon2id$v=19$m=65536,t=3,p=4$...', 'Bob', NOW(), 0, 0, NOW());
```

Note: The password hash should be a valid argon2id hash for the password "password123".

## Local backend and email

Start PostgreSQL and Mailpit, then configure and run the server. The client dev server runs at `http://localhost:8080`; the example `CLIENT_ORIGIN` and `APP_URL` values match it. In development, CORS accepts any `localhost` or `127.0.0.1` origin and port, so `8081` and other dev ports work too. In production, `CLIENT_ORIGIN` remains the single allowed origin.

```bash
docker compose up -d postgres mailpit
cp server/.env.example server/.env
yarn workspace @seabattle/server db:deploy
yarn server:dev
```

Mailpit accepts SMTP on `localhost:1025` and provides a web inbox at `http://localhost:8025`. The example server configuration uses `MAIL_PROVIDER=smtp` and `MAIL_SMTP_URL=smtp://localhost:1025`, so verification and password-reset emails stay local.

For production email delivery, set `MAIL_PROVIDER=resend`, `MAIL_API_KEY`, and a `MAIL_FROM` address on a domain verified in Resend. `APP_URL` must point to the client application because email links are built as `${APP_URL}/verify-email?token=...` and `${APP_URL}/reset-password?token=...`. The client uses `http://localhost:3001` for API requests and `ws://localhost:3001` for Socket.IO by default; set `API_URL` and `WS_URL` when building for another server. The root `.env.example` documents both variables. `yarn serve:build` uses SPA fallback so email deep links open the application.

## CI

CI runs in three stages:

1. **Checks** — `yarn typecheck`, `yarn lint:styles`, `yarn lint:js`.
2. **Tests** — run in parallel: unit tests with coverage, end-to-end tests, and visual regression tests.
3. **Build** — production bundle after `Checks` pass. It runs even if tests fail, so buildability is verified independently; on failed checks it is skipped.

Coverage is published as a workflow summary, an artifact, and a pull request comment with the delta against the latest `master` baseline.

## End-to-end tests

Functional end-to-end tests live in `e2e` (`home.spec.ts`, `auth.spec.ts`, `login.spec.ts`, `game.spec.ts`, `online-lobby.spec.ts`, `profile.spec.ts`) and use Playwright. They cover the main menu, account flows with a mocked auth API (login/logout, registration, password reset, email confirmation deep links, session restore and resend verification), local login forms, starting games with one or two players, shots and turn switching, the computer response, and the game over screen. The online-lobby scenario uses two browser contexts and a real test Socket.IO server to cover room creation, joining by code, server errors, readiness, game start, online shots on both fields and restoring the room after a page reload. Reconnect is allowed for 15 minutes; after the window or when the second player disconnects, the room closes without a winner and without changing player statistics. Profile tests cover display name, wins, losses and win rate.

- `yarn test:e2e` — build the app and run functional tests.
- `yarn test:e2e:report` — open the last HTML report.

Tests seed `Math.random` and control time with `page.clock`, so ship placement, computer moves, and turn timers are deterministic. CI runs the `e2e` project in the Playwright Linux container.

## Visual tests

Visual regression tests live in `e2e/visual` and use Playwright.

- `yarn test:visual` — build the app and run Playwright visual regression tests against Linux snapshots.
- `yarn test:visual:update` — update Playwright Linux screenshots.
- `yarn test:visual:report` — open the last HTML report.

Snapshots are stored only for Linux next to the tests in `e2e/visual/app.visual.spec.ts-snapshots` as `*-linux.png`. On non-Linux hosts the visual scripts run Playwright in the `mcr.microsoft.com/playwright:v1.66.0-noble` Docker container so they always use the Linux baseline.

CI runs visual tests in `mcr.microsoft.com/playwright:v1.66.0-noble` and compares Linux snapshots. To update them manually from Windows, build the app and run the same container (PowerShell):

```powershell
yarn build
docker run --rm --user root -v "${PWD}:/work" -w /work -e CI=true `
  mcr.microsoft.com/playwright:v1.66.0-noble `
  node node_modules/@playwright/test/cli.js test --project=chromium --update-snapshots
```

Remove `--update-snapshots` to verify the Linux snapshots locally without changing them.

## Development Setup

For easier testing of online multiplayer features, you can add two test users to your development database:

1. Run `yarn server:dev` to start the dev server
2. Create two test users manually via the registration form:
   - Email: `alice@example.com`, Password: `password123`
   - Email: `bob@example.com`, Password: `password123`
3. Verify their emails in the database by setting `emailVerifiedAt` to a valid date

Alternatively, you can add the following users directly to your database:
```sql
INSERT INTO users (id, email, password_hash, display_name, email_verified_at, wins, losses, created_at)
VALUES 
  ('alice-id', 'alice@example.com', '$argon2id$v=19$m=65536,t=3,p=4$...', 'Alice', NOW(), 0, 0, NOW()),
  ('bob-id', 'bob@example.com', '$argon2id$v=19$m=65536,t=3,p=4$...', 'Bob', NOW(), 0, 0, NOW());
```

Note: The password hash should be a valid argon2id hash for the password "password123".
