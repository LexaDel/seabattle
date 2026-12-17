# Development Setup

## Database Seeding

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