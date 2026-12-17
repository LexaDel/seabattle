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
