# Development Setup

## Database Seeding

For easier testing of online multiplayer features, seed two test users with verified emails:

```bash
yarn workspace @seabattle/server db:seed
```

This creates:
- Email: `alice@example.com`, Password: `password123`, Display name: `Alice`
- Email: `bob@example.com`, Password: `password123`, Display name: `Bob`

Alternatively, you can create users manually via the registration form and then verify their emails in the database by setting `email_verified_at` to a valid date.

### Local History & Leaderboard Seed

To populate local match history and rating (never runs against non-local `DATABASE_URL` hosts):

```bash
yarn workspace @seabattle/server db:deploy
yarn workspace @seabattle/server db:seed:analytics
```

This creates realistic Elo-based online matches (with `Game`, participants, ship stats, valid board snapshots and `RatingChange`/`RatingState`), AI training matches (`mode = AI`, no rating) and a few legacy `BACKFILL` matches (without shots/boards/rating). Re-running replaces only rows created by this seed (`id` prefix `de710000-`) and resets simulated pool counters.

Accounts (all with password `password123`):
- `alice@example.com` (`Alice`) — top of the leaderboard + online/AI/legacy history;
- `bob@example.com` (`Bob`) — mid-table leaderboard position + history;
- `outside100@example.com` (`OutsideTop100`) — ranked outside top-100 (use the «К моей позиции» button on `/rating`);
- `unranked-ai@example.com` (`DevUnrankedAI`) — `me.ranked = false` on `/rating`, only AI training matches in `/history`.
