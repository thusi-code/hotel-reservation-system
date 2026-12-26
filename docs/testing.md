# Authentication and rooms testing

Jest and Supertest exercise the Express app against PostgreSQL. Follow the
[README](../README.md) for DB_HOST, DB_PORT, DB_USER and DB_PASSWORD.
Use a local test server with a dedicated database. Run createdb only if absent.

```powershell
createdb -h localhost -p 5432 -U postgres hotel_reservation_test
cd backend
npm run test:auth
```

The suite forces and checks hotel_reservation_test before migration or writes.
It applies the initial migration only to an empty schema. Two random staff
fixtures use bcrypt and a shared transaction on one PostgreSQL connection.
Teardown rolls back fixtures and closes the pool. Identity sequences may advance.
Tests use a temporary secret, a trusted HTTPS Origin on POST and explicit
cookie forwarding. AUTH-T11 checks the Manager-only occupancy endpoint. Each run has
fresh limiter and revocation state. Successful logins are discounted and
distinct token IDs isolate logout cases.

The [consolidated report](testing/testing-report.md) records the latest automated security regressions, Chrome checks and dependency audits. The dated results below are historical.

## Evidence for 24 December 2026

The authentication suite passed 15 of 15 cases. No failures, blocked cases
or unexecuted cases in this suite. AUTH-T11 covers part of AC-05.

| Test ID | Requirement ID | Preconditions | Action / Input | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|
| AUTH-T01 | FR-01 | Manager | Log in | 200, manager | 200, manager | PASS |
| AUTH-T02 | FR-01 | Receptionist | Log in | 200, receptionist | 200, receptionist | PASS |
| AUTH-T03 | NFR-01 | Manager | Wrong password | 401, generic credentials error | 401, generic credentials error | PASS |
| AUTH-T04 | NFR-01 | Unknown user | Log in | 401, identical credentials error | 401, identical credentials error | PASS |
| AUTH-T05 | NFR-01 | Password only | Log in | 400, username required | 400, username required | PASS |
| AUTH-T06 | NFR-01 | Username only | Log in | 400, password required | 400, password required | PASS |
| AUTH-T07 | FR-01 | Valid cookie | GET me | 200, current user | 200, current user | PASS |
| AUTH-T08 | NFR-01 | No cookie | GET me | 401, authentication required | 401, authentication required | PASS |
| AUTH-T09 | NFR-01 | Malformed JWT | GET me | 401, authentication required | 401, authentication required | PASS |
| AUTH-T10 | NFR-01 | Expired signed JWT | GET me | 401, authentication required | 401, authentication required | PASS |
| AUTH-T11 | FR-01, NFR-01, AC-05 | Receptionist cookie | Request the then-current Manager test route (now replaced by `/api/occupancy`) | 403, forbidden | 403, forbidden | PASS |
| AUTH-T12 | FR-01 | Valid cookie | POST logout | 200, cookie cleared | 200, cookie cleared | PASS |
| AUTH-T13 | NFR-01 | Logged out | GET me with old cookie | 401, authentication required | 401, authentication required | PASS |
| AUTH-T14 | NFR-01 | Local and production settings | Inspect login cookies | HttpOnly, Strict, /api, 3600 s, Secure only in production | HttpOnly, Strict, /api, 3600 s, Secure only in production | PASS |
| AUTH-T15 | NFR-01 | Manager | Inspect login, me and logout JSON | Only approved fields, no hash or JWT | Only approved fields, no hash or JWT | PASS |

Manual seed check (DR-03) added three development users on the first run
and zero on the second. The three accounts’ role assignments and cost-12 hashes matched local configuration.

Later cases AUTH-T16–T18 cover the password byte boundary, login throttling, Origin rejection, CORS and selected headers. See the [manual reservation evidence](testing/manual-testing-report.md) for role controls and responsive layouts. Full security coverage and automated seed idempotency are not established by these checks. Cookie tests inspect headers
without a TLS deployment. Revocation resets on restart and is local to one
process. These results do not establish full security coverage.

## Frontend Authentication Integration Testing

On 24 December 2026, headless Chrome exercised the existing Login form
against Vite on http://localhost:5173 and the Express application on
http://localhost:5000 with local PostgreSQL. The browser run used an isolated
profile and the seeded accounts. Credentials came from the ignored backend
environment. The initial setup attempt stopped before browser scenarios
began. The complete rerun passed all 12, with zero failed, blocked or unrun.

Follow the [startup instructions](../README.md#7-running-the-application).
Use a fresh browser profile and the public local demonstration credentials.
Run each row from its stated precondition. For T05 and T06 count requests
in Network. For T09 inspect cookie presence without copying values. For T12
stop the local API only after the form loads, then restart it after the check.

| Test ID | Requirement ID | Preconditions | Action / Input | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|
| AUTH-UI-T01 | FR-01 | Signed out | Sign in as manager01 | Manager page and welcome | One success dialog with full name on /manager/dashboard | PASS |
| AUTH-UI-T02 | FR-01 | Signed out | Sign in as receptionist01 | Receptionist page and welcome | One success dialog with full name on /receptionist/dashboard | PASS |
| AUTH-UI-T03 | FR-01, NFR-01 | Login form | Use an incorrect password | Generic error dialog | One error dialog with Invalid username or password. No inline duplicate | PASS |
| AUTH-UI-T04 | FR-01 | Login form | Submit empty fields | Both required errors | Both messages inline, no dialog | PASS |
| AUTH-UI-T05 | FR-01 | Valid manager input | Submit again while pending | Loading, no duplicate | Disabled button with spinner, one POST | PASS |
| AUTH-UI-T06 | FR-01, NFR-01 | Manager signed in | Refresh manager page | Session restored | One GET /auth/me, manager page restored | PASS |
| AUTH-UI-T07 | FR-01, NFR-01, AC-05 | No cookie | Open /manager/dashboard | Login redirect | /login with form | PASS |
| AUTH-UI-T08 | FR-01, NFR-01, AC-05 | Manager signed in | Open /receptionist/dashboard | Access denied | /403 with Access denied | PASS |
| AUTH-UI-T09 | FR-01, NFR-01 | Manager signed in | Click Log out | Login and cookie cleared | Login visible, no access_token cookie | PASS |
| AUTH-UI-T10 | FR-01, NFR-01, AC-05 | Logged out | Reopen /manager/dashboard | Login redirect | /login with form | PASS |
| AUTH-UI-T11 | FR-01 | Manager signed in | Open /login | Manager redirect | /manager/dashboard | PASS |
| AUTH-UI-T12 | FR-01 | Login form loaded | Stop API and submit populated form | Connection error | Original outage verified. Simulated connection failure on rerun showed one error dialog with retry guidance | PASS |

Login notification follow-up in Chrome repeated T01-T04 against the local API.
Both welcome dialogs remained visible after navigation. For T12 the follow-up
simulated a connection failure in Chrome. Browser-simulated HTTP 429 and 500
also produced the exact requested warning and error messages respectively.
Each notification appeared once. These checks verify UI handling only.

Chrome confirmed HttpOnly, SameSite Strict and path /api. Both localStorage
and sessionStorage were empty while authenticated. Frontend lint reported
no issues, the production build completed, and all 15 backend authentication
tests passed again. The existing Login layout and component styling were
checked by source diff. No screenshot comparison or cross-browser testing
was performed. The temporary pages verify role routing only. Full AC-05
coverage depends on future protected modules. Advanced security checks
listed above remain deferred.

## Shared Rooms page — pending regression checks

These cases cover FR-02, FR-04 and AC-05. All are **not executed**.

| ID | Scenario | Expected behavior |
|---|---|---|
| ROOM-UI-01 | Open Rooms from the Receptionist sidebar and visit each tab directly. | The protected page opens at `/receptionist/rooms`. Rooms show status, capacity and rate. Room Types shows names and descriptions. Neither table exposes actions or editors. |
| ROOM-UI-02 | Search by number, filter by type and status, change pages and reset. | Both active and inactive rooms are accessible. Counts reflect matches, filters reset pagination and empty results offer no management actions. |
| ROOM-UI-03 | Search availability with invalid, equal and reversed dates, then valid dates with a type filter. Change dates during a pending search. | Invalid ranges trigger no availability request. Results show matching active rooms, nights and counts. Old results disappear. No booking controls appear. |
| ROOM-UI-04 | Compare overlapping, adjacent and cancelled stays. | Confirmed, checked-in and checked-out overlaps block availability. Adjacent and cancelled stays do not. |
| ROOM-UI-05 | Open the Manager route and exercise room and type editors and status confirmations. | Manager controls remain available. Changes refresh inventory and cancelling a confirmation leaves the room unchanged. |
| ROOM-API-01 | Check room, type and availability reads for both roles and without a session. | Valid staff reads return 200. Missing sessions return 401. |
| ROOM-API-02 | Check room and type creation and updates without a session and as a Receptionist. | Missing sessions return 401. Receptionist requests return 403. Neither changes inventory. |

## Guest management

Run `npm test` in `backend` with PostgreSQL configured as in the README.
The [guest integration suite](../backend/tests/guests.test.js) checks the database name
before using the standard fixtures in `hotel_reservation_test`. Staff fixtures, guest
edits and room price changes run inside a transaction with per-test savepoints.
Use fictional contacts only. Run `npm run lint` and `npm run build` in `frontend`.

| Case | Requirements | Verification |
|---|---|---|
| GUEST-API-01 | NFR-01, AC-05 | All five anonymous requests return 401. Manager writes and untrusted writes return 403 and leave guests unchanged. |
| GUEST-API-02 | FR-03, NFR-02, AC-06 | Register Unicode names with shared contacts, search all three fields, read details, patch one field, clear email and check empty history. |
| GUEST-API-03 | NFR-01, NFR-02, NFR-03 | Reject invalid bodies, immutable fields, IDs and queries. Verify 404 for missing guests and unchanged records after invalid writes. |
| GUEST-API-04 | FR-03, NFR-02, AC-06 | Compare ordered history to all matching references. Check all four statuses, dates, snapshots and totals after guest edits and room deactivation and repricing. |
| GUEST-UI-01 | FR-03, NFR-03, AC-05 | Visit each role's Guests link. Check for details and history on both, Add and Edit only for Receptionists, and no Delete. Try the opposite role's URL and expect access denied. |
| GUEST-UI-02 | FR-03, NFR-03, AC-06 | Register a fictional guest, correct blank fields, check success, edit the phone, clear email and reopen details. Verify the empty history message and cancelled bookings on seeded Sample Guest 4. |
| GUEST-UI-03 | NFR-03 | Search rapidly, reset, change pages and toggle the sidebar at mobile, tablet and desktop widths. Check table scrolling, keyboard dismissal and focus return. Simulate a failed save and retry with the original values. |
| GUEST-DEV-01 | NFR-04 | Run Jest, ESLint and the Vite production build. Check Rooms and Guests pagination after changes to the shared table. |

These checks cover the guest portion of AC-05 and AC-06. The complete reservation lifecycle remains outside this suite.

### Verification on 25 December 2026

- All 55 Jest tests passed across three suites, including six guest integration tests.
- Frontend ESLint and the production build passed. Vite reported a JavaScript chunk above 500 kB.
- A temporary headless Chrome check used a local build and real API with rolled-back test edits.
  At 504 px (Manager) and 1,348 px (Receptionist), role controls, page width, details,
  search and cancelled history passed. The Receptionist check also exercised blank
  submission, creation, edit prefill, phone update and success dialogs.
- The remaining manual UI cases above, including smaller phones, tablet widths,
  sidebar changes, network retry and Rooms pagination, were not verified by that check.
