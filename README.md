# Hotel Reservation and Check-In System

## Local database setup

Use Node.js with npm and PostgreSQL (verified on 17.12). The database owner
needs permission to create objects in public and install btree_gist.
From the repository root in PowerShell run

```powershell
cd backend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Set DB_HOST, DB_PORT, DB_USER and DB_PASSWORD privately in backend/.env.
Keep DB_NAME=hotel_reservation_db. The existing pg pool reads these settings
and the server checks connectivity before listening. Keep .env out of Git.

Only for databases that are missing, run the corresponding command using
PostgreSQL client tools on PATH. Substitute your local owner if needed.

```powershell
createdb -h localhost -p 5432 -U postgres hotel_reservation_db
createdb -h localhost -p 5432 -U postgres hotel_reservation_test
```

From backend run

```powershell
npm run db:migrate
npm run db:verify
npm run db:seed
npm run test:db
```

The atomic [initial migration](database/migrations/001_initial_schema.sql)
targets an empty public schema. The runner skips the six existing table names
and refuses other table sets. Compare the verification output with the
[design](docs/database-design.md) to check for drift. Verification prints
catalog definitions and does not repair them.

## Staff authentication

In the ignored backend/.env set NODE_ENV=development, PORT=5000 and
FRONTEND_ORIGIN=http://localhost:5173 (exact origin without a trailing slash).
Set JWT_SECRET to 32 random bytes in hexadecimal. For example, generate a
private value locally with the following command and keep it out of shared logs.

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))" | Set-Clipboard
```

Paste into .env and clear the clipboard. Use HTTPS for production with
NODE_ENV=production. Keep the frontend and API on the same site.

For the local staff seed, set distinct private passwords (1-72 UTF-8 bytes)
in the following variables. Quote values containing spaces or # in .env.

| Username | Role | Password variable |
|---|---|---|
| manager01 | manager | SEED_MANAGER01_PASSWORD |
| receptionist01 | receptionist | SEED_RECEPTIONIST01_PASSWORD |
| receptionist02 | receptionist | SEED_RECEPTIONIST02_PASSWORD |

After migration run these commands from backend.

```powershell
npm run seed:staff
npm start
```

The seed skips existing usernames and preserves their roles and passwords.
The server listens on port 5000 by default. See the [API contract](docs/api-documentation.md).
For testing, create hotel_reservation_test as shown above. From backend run
`npm run test:auth` for the 15 [authentication tests](docs/testing.md)
or `npm test` for all backend suites. Authentication tests create their own
fixtures and temporary signing key.

## Local demonstration

The optional booking seed (`npm run db:seed`) assigns random passwords to
new demo_manager and demo_receptionist event actors. **Older databases may
still accept previously published demo passwords.** Keep them isolated and
have the database owner rotate those credentials before sharing access.
The booking seed creates two room types, rooms 101–108, eight guests, 16 stays
and 24 events. Room 101 is booked January 10–12, **2027**. January 11–13
conflicts, January 12–14 is available and January 12–12 is invalid.

The seed runs in one transaction. A complete set of booking references skips
the run, partial sets or unique collisions abort it. Existing edits are preserved.
For a clean demo reset without deleting data, create a fresh local PostgreSQL
instance on another port, point DB_PORT there, then repeat setup. Restore
the original port to return to your previous data.

Jest uses the same host and account, forces hotel_reservation_test and checks
the connected database before setup. Reserve it for tests. Tests roll back
ordinary changes. The concurrency test verifies the committed booking and
then removes its own event and reservation by ID, even if an assertion fails.
See [results](docs/testing/database.md).

## Frontend staff login

Start PostgreSQL and complete the backend configuration, migration and staff
seed above. Run `npm start` in backend. Keep FRONTEND_ORIGIN set to
`http://localhost:5173`. In a second PowerShell terminal from the repository root run

```powershell
cd frontend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run dev -- --strictPort
```

Set `VITE_API_URL=http://localhost:5000/api` in frontend/.env and restart
Vite after changes. Only public configuration belongs in Vite variables.
Use localhost for both servers. Open [staff login](http://localhost:5173/login)
and sign in with manager01 or receptionist01 using the matching private
backend seed password. Check the role page, refresh to restore the session,
then log out before trying the other role. Both landing pages are temporary.
See [browser checks](docs/testing.md#frontend-authentication-integration-testing).
