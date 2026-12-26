# Hotel Reservation and Check-In System

## 1. Project Overview

This internal hotel application helps Receptionists find rooms, register guests and manage stays. Managers maintain room inventory and review scheduled occupancy. Both roles can use dashboards, search reservations, inspect the calendar and follow a booking's event history.

The application covers the front desk and room inventory. Customer self-service, a separate administrator role, payments, refunds, invoicing, housekeeping and restaurant operations are outside scope.

### Demonstration Video

[Watch the demonstration on Google Drive](https://drive.google.com/file/d/1IjNBO8rAJdmWHtScdasXY8oc50UOFED1/view?usp=sharing) for a walkthrough of how hotel staff manage room reservations and guest check-in.

## 2. Technology Stack

For Windows setup, install Git, PowerShell, Node.js 24.x with npm, and PostgreSQL with the `btree_gist` extension available. Add PostgreSQL's `bin` directory to `PATH` for `createdb`. The reset command requires PostgreSQL 13 or later. The testing report records an earlier migration on PostgreSQL 17.12.

| Layer | Versions resolved by the repository lockfiles |
|---|---|
| Frontend | React and React DOM 19.3.1, React Router DOM 7.18.8, Vite 8.4.5, Axios 1.23.0 |
| Interface | Tailwind CSS 4.3.5, Lucide React 1.96.0, SweetAlert2 11.26.28 |
| Calendar and reporting | FullCalendar 6.1.22 (core, React, day grid and list), Recharts 3.11.3, jsPDF 4.2.1, jsPDF AutoTable 5.0.9 |
| API and persistence | Express 5.3.0, pg 8.23.1, dotenv 18.0.10 |
| Authentication and security | bcrypt 6.0.0, jsonwebtoken 9.0.3, cookie 0.7.2, Helmet 9.0.0, CORS 2.8.6 |
| Testing | Jest 30.5.2, Supertest 7.3.2, a dedicated PostgreSQL database |

See the [backend lockfile](backend/package-lock.json) and [frontend lockfile](frontend/package-lock.json) for the full dependency trees.

## 3. System Architecture

The React client sends credentialed requests through Axios to the Express API. The API authenticates a JWT in an HTTP-only, strict same-site cookie, enforces role permissions and validates requests. Services use parameterized PostgreSQL queries and transactions. The database enforces booking constraints and calculates stay totals.

![System architecture showing the staff client, API and database](docs/diagrams/system-architecture-diagram.png)

## 4. User Roles and Permissions

| Access | Permitted actions |
|---|---|
| Both roles | View rooms, guests, booking history and prices. Search availability, use the reservation calendar, inspect events and cancel confirmed bookings. |
| Receptionist only | Register and update guests, confirm bookings, check guests in and check guests out. |
| Manager only | Create and update room types and rooms, change rates and active status, and view occupancy, estimated revenue and reservation reports. Export occupancy and revenue as PDF and reservation details as CSV. |

Managers do not inherit Receptionist permissions. The API enforces the [permission matrix](docs/permission-matrix.md).

## 5. Installation and Configuration

### Clone and install

Start the local PostgreSQL service. In PowerShell, run these commands from the directory where you want the project.

```powershell
git clone https://github.com/thusi-code/hotel-reservation-system.git
Set-Location hotel-reservation-system

Set-Location backend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }

Set-Location ../frontend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
Set-Location ..
```

The last command returns to the repository root. If you received a source archive, open the extracted project directory and start with `Set-Location backend` above.

### Configure the API and PostgreSQL

Edit `backend/.env` using the [backend example](backend/.env.example). Keep both local `.env` files out of Git. Check for existing PowerShell environment variables if the application ignores an edited value, since dotenv preserves variables already set.

| Setting | Local configuration |
|---|---|
| `NODE_ENV`, `PORT` | `development` and `5000` |
| `FRONTEND_ORIGIN` | `http://localhost:5173` with no trailing slash |
| `DB_HOST`, `DB_PORT` | `localhost` and `5432` for a default local installation |
| `DB_NAME` | `hotel_reservation_db` |
| `DB_USER`, `DB_PASSWORD` | Your local PostgreSQL login and its password. The examples use `postgres`. |
| `JWT_SECRET` | A private 64-character hexadecimal value generated below |

The database owner needs permission to create objects in `public` and install `btree_gist`. Reset also requires access to the `postgres` maintenance database, database creation privileges, and permission to drop the existing development database and terminate its sessions.

Generate a secret locally without printing it to the terminal.

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))" | Set-Clipboard
```

Paste the value after `JWT_SECRET=` in `backend/.env`, save the file and clear the clipboard with `Set-Clipboard -Value ''`. Never share the secret or database password.

### Configure the web client

Set `VITE_API_URL=http://localhost:5000/api` in `frontend/.env` as shown in the [frontend example](frontend/.env.example). Vite variables are public. Use `localhost` consistently for both servers and restart them after configuration changes.

## 6. Database Setup and Reset

### Recommended setup for a fresh demonstration

From the repository root, run the following once after configuring both environment files. No prior database creation is needed.

**If the development database exists, reset permanently deletes it.** Stop the API and back up any data you need first. To preserve an existing database, skip reset.

```powershell
Set-Location backend
npm run db:reset
```

Type exactly `hotel_reservation_db` at the interactive prompt and press Enter. An incorrect response or cancellation aborts the operation. Reset requires `NODE_ENV=development`, `DB_NAME=hotel_reservation_db` and a loopback host such as `127.0.0.1`, `::1` or `localhost` resolving to loopback.

The [database script](backend/scripts/database.js) connects to `postgres` and checks creation privileges. If the development database exists, PostgreSQL's `DROP DATABASE ... WITH (FORCE)` targets only its connections and drops it. If absent, creation proceeds directly. The configured login owns the new database. The script then runs migration, seeding and verification in order. A later failure cannot restore a dropped database.

When `Development database reset complete.` appears, continue to section 7. Verification prints the schema for inspection. It does not check seed counts or run the automated tests.

### Optional database commands

These commands run from `backend` against an existing database. Skip them after a successful reset. For a manual setup only, create an absent database with `createdb -h localhost -p 5432 -U postgres hotel_reservation_db`, adjusting the connection options to match your configuration. Then migrate, choose either full or staff-only seeding, and verify.

| Command | Effect |
|---|---|
| `npm run db:migrate` | Applies the [atomic initial migration](database/migrations/001_initial_schema.sql) to an empty public schema. Skips the expected six table names and rejects other table sets. |
| `npm run db:seed` | Inserts staff and demonstration records in one transaction under an advisory lock. Complete fixtures are preserved. Partial booking references or incomplete event histories abort the operation. |
| `npm run db:verify` | Prints [catalog definitions](database/verify.sql) for comparison with the [database design](docs/database-design.md). It does not repair drift. |
| `npm run seed:staff` | Adds missing demonstration accounts after migration. Existing usernames retain their passwords and roles. |

Keep `hotel_reservation_db` for development and `hotel_reservation_test` exclusively for automated tests. Reset cannot target the test database.

## 7. Running the Application

After database setup, open two PowerShell terminals at the repository root.

**Terminal 1 — API**

```powershell
Set-Location backend
npm start
```

The server checks PostgreSQL connectivity before listening. Use `npm run dev` instead for automatic restarts with nodemon. The API base URL is `http://localhost:5000/api`. The [health endpoint](http://localhost:5000/api/health) should return `success: true` and `Hotel Reservation API is running`. This endpoint does not repeat the startup database check.

**Terminal 2 — web client**

```powershell
Set-Location frontend
npm run dev -- --strictPort
```

Open [staff login](http://localhost:5173/login). Strict port mode keeps the browser origin aligned with `FRONTEND_ORIGIN`. If port 5173 is occupied, free it before restarting Vite. Sign in, refresh to check session restoration and log out before changing roles.

## 8. Sample Staff Credentials

**Public local demonstration credentials only.** Use these accounts only on an isolated local instance. New accounts, including seeded accounts, and the dummy login hash use bcrypt cost 12. Existing hashes remain valid at their stored cost. Login accepts up to 72 UTF-8 bytes.

| Username | Password | Role |
|---|---|---|
| manager01 | Manager@01 | Manager |
| receptionist01 | Receptionist@01 | Receptionist |
| receptionist02 | Receptionist@02 | Receptionist |

## 9. Demonstration Data

A fresh development seed populates six tables with 42 columns in total.

| Table | Records | Contents |
|---|---:|---|
| `users` | 3 | One Manager and two Receptionists |
| `room_types` | 2 | Standard and Deluxe |
| `rooms` | 8 | Rooms 101–107 active, room 108 inactive |
| `guests` | 8 | Fictional NIC and passport holders with complete and omitted optional fields |
| `reservations` | 16 | Exactly two per guest, including 10 `confirmed`, 2 `checked_in`, 2 `checked_out` and 2 `cancelled` |
| `reservation_events` | 24 | 16 confirmations, four check-ins, two check-outs and one cancellation by each role |
| **Total** | **61** | |

Development dates use the Asia/Colombo calendar **on the day of seeding**. Arrivals, departures, current stays and upcoming bookings do not automatically move forward. Repeating the seed preserves complete fixtures. The test database uses fixed January 2027 dates and all eight rooms active.

### Booking boundaries

Room 101 retains a non-cancelled January 10–12, 2027 booking. At seed time it is `confirmed` through January 10, `checked_in` on January 11 and `checked_out` from January 12. Its two nights at LKR 80 total LKR 160.

| Room 101 request in January 2027 | Expected result against the fresh fixture |
|---|---|
| January 11–13 | Conflict because January 11 is booked |
| January 12–14 | Available because the previous stay ends on January 12 |
| January 12–12 | Invalid because the stay has zero nights |

The API rejects past arrivals. Once the fixed dates are historical, inspect them in the calendar and use **room 107** for a live demonstration. Let `D` be the Colombo seed date. The booking covers `D+10` to `D+12`. Request `D+11` to `D+13` for a conflict, `D+12` to `D+14` for an available adjacent stay, or `D+12` to `D+12` for an invalid stay. The cancelled booking on the adjacent dates does not block them.

### Assessment checks on a fresh development seed

- **Occupancy.** Before changing bookings, use the Manager occupancy report for `D+10` with all room types. Expect rooms 104 and 107, plus room 101 only if that date is January 10 or 11, 2027.
- **Concurrency.** Sign in as the two Receptionists using separate browser profiles. Submit valid bookings for room 104 from `D+5` to `D+7` simultaneously. Expect one confirmation and one conflict.
- **Cancellation.** Cancel the confirmed room 105 stay from `D+3` to `D+6` as either role. As a Receptionist, search again and rebook those dates. Check that the cancelled booking retains its history and that the checked-in room 102 stay cannot be cancelled.

## 10. Core Business Rules

- **Dates and availability.** Stays use `[arrival, departure)`. Arrival must be today or later and departure must follow arrival. A non-cancelled stay conflicts when its arrival precedes the requested departure and its departure follows the requested arrival. Only active rooms accept new bookings.
- **Confirmation.** Availability search is advisory. The API validates the guest under a shared lock, locks the room for update, rechecks availability and dates, and writes the booking and confirmation event atomically. A PostgreSQL GiST exclusion constraint prevents competing overlapping bookings from both committing.
- **Pricing.** The server snapshots the room's nightly rate at confirmation. PostgreSQL generates nights as departure minus arrival and total amount as nights multiplied by the snapshot. Later rate changes preserve booked prices.
- **Lifecycle.** Receptionists confirm bookings and move them from `confirmed` to `checked_in` to `checked_out`. Check-in requires the current Colombo date to fall within the stay. Check-out requires checked-in status and may occur before or after the scheduled departure date.
- **Cancellation.** Either role may move a confirmed booking to `cancelled`, immediately releasing its dates. Checked-out and cancelled states are terminal. Transitions record the authenticated actor in read-only event history.
- **Guest identity.** Full name, phone, identity type and number are required. NICs accept 12 digits or nine digits followed by V or X in either case. Passports accept letters and digits with single spaces or hyphens between groups. Booking, check-in and check-out validate the stored guest record. Cancellation does not require identity revalidation. Email, nationality and address are optional.
- **Booked room count.** Count distinct rooms where `arrival ≤ report date < departure` and status is not `cancelled`. Confirmed, checked-in and checked-out stays count even if a room is later deactivated. This measures scheduled occupancy rather than physical presence.

## 11. Testing

### Run the backend suites

Leave `DB_NAME=hotel_reservation_db` in `backend/.env`. Create the dedicated test database **only if absent**. Match the host, port and login to your backend settings. The PostgreSQL client may prompt for the password.

```powershell
createdb -h localhost -p 5432 -U postgres hotel_reservation_test
```

From the repository root, run the suites without a separate migration, seed or running API.

```powershell
Set-Location backend
npm test
```

Jest runs serially. The suites select `hotel_reservation_test`, check the connected database and prepare their own schema and fixtures. Tests can commit and clean up records, so keep personal and development data out of this database. From `backend`, use `npm run test:auth` or `npm run test:db` for focused checks.

### Automated testing results

| Backend baseline before maintainability cleanup | Result |
|---|---|
| Date and command | December 26, 2026 · `npm test` |
| Suites | 8/8 passed |
| Automated tests | 114/114 passed |
| Failed tests | 0 |
| Execution time | 17.058 seconds (last of three consecutive passing runs) |

The [consolidated testing report](docs/testing/testing-report.md) maps database, authentication, guest, room, reservation, calendar and occupancy tests to acceptance criteria. It also records seven additional security regressions, browser checks and dependency audits.

The [testing notes](docs/testing.md) document selected browser checks of guest search, role controls, history and Receptionist edits. The backend results do not establish complete browser, responsive layout, dashboard, calendar interaction or export coverage.

### Manual reservation testing

The [manual testing report](docs/testing/manual-testing-report.md) records **6 Pass and 1 Partial Pass** across seven cases with 11 inline screenshots. The passing cases cover filtering, confirmation, overlap prevention, displayed lifecycle history, cancellation and role-specific controls. At 360 × 800, some summary labels wrap within words. The tablet and large-screen views are documented alongside the mobile result.

To repeat the checks, use the sample staff accounts and follow each case’s inputs and expected result. The screenshots show a working demonstration database with additional bookings and inventory changes. For historical dates, use equivalent eligible stays from section 9 and record new results separately.

### Security and validation

Room searches accept 255 characters and new or changed guest addresses accept 500. Guest saves serialize matching identity checks and preserve the explicit duplicate warning. The editor sends the original guest version on PATCH, including confirmation retries. A stale form returns HTTP 409. Older clients can omit the version but lose protection against edits made before submission. Unmatched API requests reaching the fallback receive a JSON 404.

Logout revocations and login throttling are process-local. Restarting the API clears them. Before the maintainability cleanup, both production dependency audits and the full frontend audit reported zero findings. The full backend audit reported 18 moderate findings in the Jest development chain.

## 12. Project Structure

```text
hotel-reservation-system/
├── backend/
│   ├── scripts/database.js   Database administration and fixtures
│   ├── src/                  Express app, configuration, middleware, routes and services
│   └── tests/                Jest integration suites and shared setup
├── database/
│   ├── migrations/           PostgreSQL schema
│   └── verify.sql            Catalog inspection
├── frontend/src/             React pages, components, routes, hooks and API services
├── docs/                     Specifications, diagrams and testing evidence
└── README.md
```

### Code Quality and Maintainability

The static audit covered frontend and backend source, imports, dependencies, repeated logic and component complexity. The cleanup removed unused assets, a form component, an unused notification helper and four direct dependencies.

React pages share layouts, form controls, tables and a [data-loading hook](frontend/src/hooks/useData.js) that cancels obsolete requests and supports refresh. Shared utilities handle date formatting, role labels, reservation status presentation and [API errors](frontend/src/services/api.js). Express middleware enforces access controls, routes validate requests using [shared validators](backend/src/validation.js), and services manage business rules and PostgreSQL transactions.

Client-side validation mirrors selected server rules for immediate feedback. Keep both layers aligned when changing limits. The automated baseline predates this cleanup. Post-cleanup regression and browser verification remain pending.

## 13. Technical Documentation

- [Requirements and acceptance criteria](docs/requirements.md) · [Permission matrix](docs/permission-matrix.md)
- [Database design](docs/database-design.md) · [API documentation](docs/api-documentation.md)
- [Automated testing report](docs/testing/testing-report.md) · [Manual testing report](docs/testing/manual-testing-report.md) · [Additional testing notes](docs/testing.md)
- [Entity relationship diagram](docs/diagrams/erd.png) · [Reservation state diagram](docs/diagrams/reservation-state-diagram.png) · [System architecture](docs/diagrams/system-architecture-diagram.png)

## 14. Assumptions and Known Limitations

- One reservation covers one room and one primary guest. Prices are displayed in Sri Lankan rupees (LKR). Capacity is room metadata. Party-size validation and multi-room bookings are outside scope.
- Confirmed booking details cannot be edited or deleted. Cancel and rebook eligible stays to change dates or rooms. Guest history displays the current linked guest details.
- Identity checks validate format locally. They do not verify documents externally or guarantee globally unique passport numbers.
- The [requirements](docs/requirements.md) identify shared cancellation, shared read-only event history and mandatory guest identity as intentional extensions to the SE-07 brief.
- Revenue estimates use scheduled nights within the report period and the original nightly rate. They exclude cancellations and do not measure payments received.
- The setup targets a local demonstration. A production configuration requires HTTPS, same-site client and API hosting, private credentials and `NODE_ENV=production`.

## 15. AI Assistance Disclosure

OpenAI Codex assisted with the database seed fixtures, the local reset command and the drafting and review of this README. Codex also assisted with security and maintainability changes, regression tests, browser checks and documentation review. The manual reservation results and screenshots were supplied as project evidence.
