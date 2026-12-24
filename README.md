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

## Local demonstration

| Role | Username | Public demo password |
|---|---|---|
| Receptionist | demo_receptionist | Demo-receptionist-2027! |
| Manager | demo_manager | Demo-manager-2027! |

Use these synthetic accounts only in local demos. The seed hashes passwords
with bcrypt. It creates two room types, rooms 101–108, eight guests, 16 stays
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
