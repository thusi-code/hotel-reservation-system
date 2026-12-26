# Hotel Reservation and Check-in System — Backend Integration Testing Report

## 1. Testing Overview

On December 26, 2026, **114 tests passed across eight suites in 17.058 seconds on the last of three consecutive full runs**. The prior owner-reported baseline was 107 passing tests in seven suites in 16.176 seconds. Section 5 maps the cases to assertions and Section 6 summarizes the core booking criteria.

## 2. Testing Objectives and Scope

The suite checks core staff workflows, authentication, role restrictions, validation, database integrity and concurrent reservation handling. It follows the [requirements](../requirements.md), [permission matrix](../permission-matrix.md), [database design](../database-design.md) and [API documentation](../api-documentation.md). Both roles can read inventory and reservation history and cancel confirmed bookings. Managers manage inventory and read occupancy. Receptionists maintain guests, book rooms and perform check-in and check-out.

## 3. Testing Environment and Tools

The Node.js backend uses Express, PostgreSQL through `pg`, Jest and Supertest. The [backend package](../../backend/package.json) declares Jest `^30.5.2` and Supertest `^7.3.2`. From `backend/`, `npm test` invokes `jest --runInBand`. Focused scripts include `npm run test:db` and `npm run test:auth`. The dedicated database is `hotel_reservation_test`.

### Reproducing the suite

Follow the [installation steps](../../README.md#5-installation-and-configuration) and [test database instructions](../../README.md#11-testing). Create `hotel_reservation_test` once if absent, using the configured PostgreSQL host, port and account. Keep the development database separate. Test setup checks the connected database and prepares the schema and fixtures. Do not run `db:reset` for tests.

From `backend/`, run `npm test` for all suites. Use `npm run test:auth` or `npm run test:db` for authentication or database checks. To select another suite, use its source path, for example `npm test -- --runTestsByPath tests/guest-security.test.js`.

## 4. Testing Methodology

- Direct SQL cases check PostgreSQL error codes, named constraints, generated amounts, transaction rollback and persisted rows.
- Supertest sends HTTP requests to the real Express application. Temporary staff accounts sign in through `POST /api/auth/login`. Tests reuse the returned cookies and send the trusted Origin on writes except when exercising security failures.
- [Shared utilities](../../backend/tests/integration.js) prepare fixtures and sessions for rooms, reservations, guest security, calendar and occupancy. Relative dates use the hotel day in Asia/Colombo and UTC calendar arithmetic. Fixed January 2027 fixtures support reproducible historical counts.
- Reservation tests compare stored bookings and events before and after rejected writes. The concurrency case holds a room lock until two independent request sessions are blocked, then releases it and checks both responses and the committed result. Serial Jest execution still permits concurrent requests within a case.

## 5. Detailed Test Cases and Results

Each parameterized Jest invocation has its own row. Assertions and loops within one invocation stay together. Authentication IDs and the original DB01–DB09 groups are preserved, with suffixes for individual database cases. Case IDs remain stable as regression cases are added. The tables summarize the assertions in the passing suite.

### 5.1 Database Integration Testing

[database.test.js](../../backend/tests/database.test.js) · 34 cases

| Test ID | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| DB01.01 | Duplicate value — Username shared by two temporary users | Reject update under the unique constraint. | SQLSTATE 23505 | Passed |
| DB01.02 | Duplicate value — Room number 102 | Reject update under the unique constraint. | SQLSTATE 23505 | Passed |
| DB01.03 | Duplicate value — Room type Deluxe | Reject update under the unique constraint. | SQLSTATE 23505 | Passed |
| DB01.04 | Duplicate value — Reference DEMO-2027-102 | Reject update under the unique constraint. | SQLSTATE 23505 | Passed |
| DB01.05 | Room → room type with missing parent | Reject foreign key −1. | SQLSTATE 23503 | Passed |
| DB01.06 | Reservation → room with missing parent | Reject foreign key −1. | SQLSTATE 23503 | Passed |
| DB01.07 | Reservation → guest with missing parent | Reject foreign key −1. | SQLSTATE 23503 | Passed |
| DB01.08 | Event → reservation with missing parent | Reject foreign key −1. | SQLSTATE 23503 | Passed |
| DB01.09 | Event → actor with missing parent | Reject foreign key −1. | SQLSTATE 23503 | Passed |
| DB01.10 | Delete a guest with a reservation | Restrict deletion of the referenced guest. | SQLSTATE 23503 | Passed |
| DB02.01 | Room capacity 0 | Reject the value under the column check. | SQLSTATE 23514 | Passed |
| DB02.02 | Room rate −1 | Reject the value under the column check. | SQLSTATE 23514 | Passed |
| DB02.03 | Room rate NaN | Reject the value under the column check. | SQLSTATE 23514 | Passed |
| DB02.04 | Snapshot rate 0 | Reject the value under the column check. | SQLSTATE 23514 | Passed |
| DB02.05 | Snapshot rate NaN | Reject the value under the column check. | SQLSTATE 23514 | Passed |
| DB02.06 | Reservation status pending | Reject the value under the column check. | SQLSTATE 23514 | Passed |
| DB02.07 | Staff role admin | Reject the value under the column check. | SQLSTATE 23514 | Passed |
| DB02.08 | Whitespace-only guest phone | Reject the value under the column check. | SQLSTATE 23514 | Passed |
| DB03.01 | Event NULL → cancelled | Reject the event under the transition check. | SQLSTATE 23514 | Passed |
| DB03.02 | Event confirmed → checked_out | Reject the event under the transition check. | SQLSTATE 23514 | Passed |
| DB03.03 | Event checked_in → cancelled | Reject the event under the transition check. | SQLSTATE 23514 | Passed |
| DB03.04 | Event checked_out → confirmed | Reject the event under the transition check. | SQLSTATE 23514 | Passed |
| DB03.05 | Event cancelled → checked_in | Reject the event under the transition check. | SQLSTATE 23514 | Passed |
| DB03.06 | Event confirmed → unknown | Reject the event under the transition check. | SQLSTATE 23514 | Passed |
| DB04.01 | January 12–12, 2027 | Reject zero nights. | SQLSTATE 23514 | Passed |
| DB04.02 | January 13–12, 2027 | Reject reversed dates. | SQLSTATE 23514 | Passed |
| DB04.03 | February 29, 2027 | Reject an impossible arrival. | SQLSTATE 22008 | Passed |
| DB04.04 | Infinite departure | Reject the unbounded stay. | SQLSTATE 22008 | Passed |
| DB04.05 | Room 101, January 11–13, 2027 | Exclude overlap with January 10–12. | SQLSTATE 23P01 | Passed |
| DB05 | Adjacent stays and pricing | Accept January 8–10 and 12–14. Calculate 2 × 12.35 and retain the original price after a rate change to 999. | Both accepted. New total 24.70, original rate 80.00 and total 160.00. | Passed |
| DB06 | Reuse cancelled dates | Cancel the seed stay and insert a replacement for January 10–12. | One replacement inserted. | Passed |
| DB07 | Booked rooms on January 11, 2027 | Count six distinct non-cancelled rooms, excluding 104 and 108. | Six rooms counted. | Passed |
| DB08 | Rollback after overlap | Undo the earlier insert in the failed transaction. | No probe row remained. | Passed |
| DB09 | Concurrent SQL inserts | Block the second session until the first commits, then reject the conflict. | 23P01 for the second insert. One winner verified before cleanup. | Passed |

### 5.2 Authentication Testing

[auth.test.js](../../backend/tests/auth.test.js) · 18 cases

| Test ID | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| AUTH-T01 | Manager login | Accept the valid credentials and return the Manager user. | 200, matching user. | Passed |
| AUTH-T02 | Receptionist login | Accept the valid credentials and return the Receptionist user. | 200, matching user. | Passed |
| AUTH-T03 | Incorrect password | Reject a password with its significant spaces removed. | 401, generic credential error. | Passed |
| AUTH-T04 | Unknown username | Return the same error as an incorrect password. | 401, generic credential error. | Passed |
| AUTH-T05 | Missing username | Identify the required username field. | 400, username error. | Passed |
| AUTH-T06 | Missing password | Identify the required password field. | 400, password error. | Passed |
| AUTH-T07 | Current session | GET /api/auth/me returns the signed-in Manager. | 200, matching user. | Passed |
| AUTH-T08 | No token | Require authentication for the current user. | 401, authentication required. | Passed |
| AUTH-T09 | Malformed JWT | Reject the invalid cookie. | 401, authentication required. | Passed |
| AUTH-T10 | Expired JWT | Reject the signed token after its lifetime. | 401, authentication required. | Passed |
| AUTH-T11 | Receptionist on Manager-only `GET /api/occupancy` | Deny access through the role middleware. | 403 Forbidden. | Passed |
| AUTH-T12 | Logout | Clear the access cookie at /api with a past expiry. | 200, empty cookie expiring January 1, 1970. | Passed |
| AUTH-T13 | Reuse logged-out token | Reject the original cookie after logout. | 200 logout followed by 401. | Passed |
| AUTH-T14 | Cookie settings in test and production modes | Require HttpOnly, SameSite=Strict, Path=/api and Max-Age=3600. Require Secure only in production mode. | Both 200 responses matched the respective flags. | Passed |
| AUTH-T15 | Safe authentication bodies | Limit login, current-user and logout responses to the expected public fields. | All three 200 bodies matched exactly. | Passed |
| AUTH-T16 | Password boundary and compatibility | Check bcrypt cost 12, verify an older cost-10 hash and submit 72 and 73 UTF-8 bytes. | Valid length reaches credential checking (401 for a wrong password). Excess length returns 400. | Passed |
| AUTH-T17 | Origin and throttling | Reject missing and foreign origins, then send ten invalid forms and an eleventh attempt. | 403 for origin failures, ten 400 responses, then 429. | Passed |
| AUTH-T18 | Unknown API path | Check JSON, credentialed CORS and Helmet on an unmatched GET. | 404 with a safe message and nosniff. Only the trusted origin receives the allow-origin header. | Passed |

### 5.3 Guests Management Testing

[guests.test.js](../../backend/tests/guests.test.js) · 6 cases

| Test ID | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| GST-T01 | Anonymous guest operations | Protect list, detail, history, creation and update. | 401 on all five operations. | Passed |
| GST-T02 | Manager writes and missing or untrusted origins | Forbid creation and updates without changing the list. | 403 and unchanged guest list. | Passed |
| GST-T03 | Register, search, edit and read guests | Allow shared contacts with distinct identities and optional email. Normalize fields, mask list identities, treat wildcards literally and preserve untouched fields. | 201 creates and 200 searches, edits and reads. Stored fields matched, both roles saw details and empty history. | Passed |
| GST-T04 | Invalid IDs and queries | Reject malformed IDs, unsupported, repeated or oversized filters and distinguish missing records. | 400 for invalid requests, 404 for absent guests. | Passed |
| GST-T05 | Invalid guest writes | Reject invalid contact or identity fields, missing required values and empty patches. | 400 with unchanged list and database rows. | Passed |
| GST-T06 | Guest edits and booking history | Preserve seeded references, dates, rates and totals across all four statuses after name edits. | 200 reads matched before and after edits across roles. | Passed |

### 5.4 Rooms Management and Availability Testing

[rooms.test.js](../../backend/tests/rooms.test.js) · 17 cases

| Test ID | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| ROOM-T01 | Anonymous inventory access | Protect room and type reads, creates, edits and availability. | 401 throughout. | Passed |
| ROOM-T02 | Manager inventory reads | Return seeded type and room 101 and allow availability lookup. | 200 on all three reads, fixtures present. | Passed |
| ROOM-T03 | Receptionist inventory reads | Return seeded type and room 101 and allow availability lookup. | 200 on all three reads, fixtures present. | Passed |
| ROOM-T04 | Receptionist management attempts | Deny room and type creation and edits. | 403 on four writes, room 101 unchanged. | Passed |
| ROOM-T05 | Manager creates and edits a type | Trim the name and preserve the description on rename. | 201 then 200, updated name and original description persisted. | Passed |
| ROOM-T06 | Duplicate Deluxe type | Reject the duplicate name. | 409 conflict. | Passed |
| ROOM-T07 | Invalid type input and IDs | Reject empty, blank, incorrectly typed or unsupported fields and distinguish absent IDs. | 400 for invalid input or ID, 404 for missing record. | Passed |
| ROOM-T08 | Manager creates and edits a room | Default to active, then change capacity and rate before deactivation without losing other fields. | 201 then two 200 updates. Capacity 4, rate 60.50 and inactive status persisted. | Passed |
| ROOM-T09 | Duplicate room 101 | Reject a reused room number. | 409 conflict. | Passed |
| ROOM-T10 | Unknown type on creation | Reject the invalid room type reference. | 400 returned. | Passed |
| ROOM-T11 | Invalid room fields and IDs | Reject invalid capacity, rate, number, active flag, type ID and extra fields. | 400 for invalid input or ID, 404 for absent room. | Passed |
| ROOM-T12 | Combined room filters | Match partial case-insensitive number, type and active status together. | 200, one match and none for each mismatched filter. | Passed |
| ROOM-T13 | Availability by type and active status | Include room 101 for its type, exclude unknown types and inactive rooms. | 200, room excluded after deactivation. | Passed |
| ROOM-T14 | Room 101 January boundaries | For a January 10–12 stay, block 11–13, allow 12–14 and reject 12–12. Shift the fixture to a future January if needed. | 200 searches excluded then included 101. Zero nights returned 400. | Passed |
| ROOM-T15 | Cancelled room 104 stay | Allow an overlapping availability search against a cancelled fixture. | 200, room 104 included. | Passed |
| ROOM-T16 | Invalid availability ranges | Reject missing dates, February 30, past arrival and reversed dates. | 400 for every range. | Passed |
| ROOM-T17 | Search length | Submit 255 and 256 Unicode code points. | 200 and 400 respectively. | Passed |

### 5.5 Reservations Management Testing

[reservations.test.js](../../backend/tests/reservations.test.js) · 26 cases

| Test ID | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| RES-T01 | Anonymous reservation requests | Protect list, details, events, creation and transitions. | 401 throughout, writes left state unchanged. | Passed |
| RES-T02 | Manager attempts restricted writes | Deny creation, check-in and check-out. | 403, no booking or event changes. | Passed |
| RES-T03 | Confirmed three-night booking | Generate a BK- reference with 20 uppercase hexadecimal characters. Store guest, room, 3 × 42.35 and one Receptionist creation event. | 201, confirmed total 127.05. Both roles read the correct event. | Passed |
| RES-T04 | Unknown guest | Reject a missing guest without booking. | 404, no rows added. | Passed |
| RES-T05 | Unknown room | Reject a missing room without booking. | 404, no rows added. | Passed |
| RES-T06 | Ineligible guest at creation | Reject an invalid identity profile. | 400, no booking or event. | Passed |
| RES-T07 | Eligibility at check-in | Revalidate the guest after the profile becomes invalid. | 400, confirmed booking and events unchanged. | Passed |
| RES-T08 | Eligibility at check-out | Revalidate the checked-in guest after a profile change. | 400, checked-in booking and events unchanged. | Passed |
| RES-T09 | Booking amount overflow | Roll back 10,001 nights at 99,999,999.99. | 400, no reservation or event. | Passed |
| RES-T10 | Inactive room | Reject booking after Manager deactivation. | 409, no reservation or event. | Passed |
| RES-T11 | Invalid creation body | Reject omitted fields, invalid ID types or values and supplied snapshot or actor overrides. | 400, stored state unchanged. | Passed |
| RES-T12 | Invalid stay dates | Reject zero nights, reversed dates, past arrival and February 30. | 400, no booking or event. | Passed |
| RES-T13 | Overlap and adjacency | Reject a partial overlap and accept arrival on the first departure date. | 201, 409, 201. Two joined booking and event rows. | Passed |
| RES-T14 | Rate change after booking | Keep the first total and use 77.00 for the next one-night stay. | 200 rate update. Original total 127.05, new total 77.00. | Passed |
| RES-T15 | Receptionist details and filters | Match reference, status and both dates. Omit identity, phone, email and address from summaries. | 200, matching details and one safe summary. Mismatches returned empty lists. | Passed |
| RES-T16 | Manager details and filters | Match reference, status and both dates. Omit identity, phone, email and address from summaries. | 200, matching details and one safe summary. Mismatches returned empty lists. | Passed |
| RES-T17 | Invalid or absent reservation IDs | Distinguish malformed and missing IDs for details, events and cancellation. | 400 and 404 respectively, no state changes. | Passed |
| RES-T18 | Check-in and check-out lifecycle | Preserve dates and pricing. Both roles must see ordered creation, check-in and check-out events with correct actors, statuses and timestamps. | 200 transitions persisted. Three events in increasing ID and nondecreasing time order. | Passed |
| RES-T19 | Early check-in | Reject check-in before arrival. | 409, booking and history unchanged. | Passed |
| RES-T20 | Departure-day check-in | Reject check-in at the exclusive stay end. | 409, booking and history unchanged. | Passed |
| RES-T21 | Premature check-out and unsupported target | Reject check-out from confirmed and an explicit confirmed target. | 409 then 400, state unchanged. | Passed |
| RES-T22 | Checked-in cancellation and repeat check-in | Deny cancellation by either role and reject another check-in. | 409 throughout, state unchanged. | Passed |
| RES-T23 | Checked-out cancellation and repeat check-out | Reject both operations after departure processing. | 409 for both, state unchanged. | Passed |
| RES-T24 | Receptionist cancellation | Release the room, record the Receptionist actor, reject repeat cancellation and check-in, allow rebooking. | 200 cancellation, availability restored, two events, two 409 responses and a new 201 booking. | Passed |
| RES-T25 | Manager cancellation | Release the room, record the Manager actor, reject repeat cancellation and check-in, allow rebooking. | 200 cancellation, availability restored, two events, two 409 responses and a new 201 booking. | Passed |
| RES-T26 | Simultaneous booking requests | Observe two blocked sessions, then permit exactly one booking and one Receptionist creation event. | One 201 and one 409 room conflict. Only the confirmed winner and its event persisted. | Passed |

### 5.6 Reservation Calendar Testing

[calendar.test.js](../../backend/tests/calendar.test.js) · 5 cases

| Test ID | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| CAL-T01 | Calendar access | Require authentication and return matching January 10–12 results to both roles. | 401 anonymously, 200 and eight matching rows per role. | Passed |
| CAL-T02 | Calendar response fields | Find DEMO-2027-101 with ID, guest name, room, dates, reference and status only. | 200, one confirmed room 101 entry without identity fields. | Passed |
| CAL-T03 | Half-open calendar windows | Include January 11–13 overlaps and exclude stays touching January 12–20 only at an endpoint. | 200, eight then zero rows. | Passed |
| CAL-T04 | Cancelled status filter | Limit the January 10–12 window to cancellations. | 200, only rooms 104 and 108. | Passed |
| CAL-T05 | Invalid calendar windows | Reject missing, incomplete, impossible, equal and reversed dates. | 400 for each query. | Passed |

### 5.7 Occupancy Reports Testing

[reports.test.js](../../backend/tests/reports.test.js) · 5 cases

| Test ID | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| OCC-T01 | Occupancy access | Require authentication and Manager permission. | 401 anonymously and 403 for Receptionist. | Passed |
| OCC-T02 | January 11, 2027 status policy | Count confirmed 101/105, checked-in 102/106 and checked-out 103/107. Exclude cancelled 104/108. | 200, booked_room_count 6. | Passed |
| OCC-T03 | Arrival and departure boundaries | Count the January 10 arrivals and exclude them on January 12. | 200, counts 6 and 0 respectively. | Passed |
| OCC-T04 | Second round and empty date | Count all eight January 20 bookings and none on January 19. | 200, counts 8 and 0 respectively. | Passed |
| OCC-T05 | Invalid occupancy date | Reject missing date, February 29 in 2027 and slash-formatted input. | 400 for all three queries. | Passed |

### 5.8 Guest security

[guest-security.test.js](../../backend/tests/guest-security.test.js) · 3 cases

| ID | Scenario | Verified result | Status |
|---|---|---|---|
| SEC-G01 | Competing normalized passport writes | PostgreSQL reported the second session waiting. After the first commit the API returned 409 with one row stored. Explicit confirmation returned 201 and two rows. | Passed |
| SEC-G02 | Stale guest form | A current version saved successfully. A stale retry with duplicate confirmation returned 409 and preserved the newer phone. | Passed |
| SEC-G03 | Address boundaries | 500 Unicode characters accepted, 501 rejected on creation and edit. Failed edit preserved the original address. A longer legacy address survived an unrelated update. | Passed |

## 6. Acceptance criteria and requirement coverage

| Acceptance criterion | Test IDs | Verification method | Result |
|---|---|---|---|
| AC-01 — Prevent simultaneous overlapping bookings | DB09, RES-T26 | Observe blocking in PostgreSQL and through concurrent API requests. Verify one committed winner and its event. | Passed |
| AC-02 — Allow adjacent stays and reject zero nights | DB04.01, DB04.05, DB05, ROOM-T14, RES-T12, RES-T13 | Compare room 101 availability on the specified January boundaries with SQL and booking API outcomes. | Passed |
| AC-03 — Release cancelled dates and protect checked-in stays | DB03.03, DB06, ROOM-T15, RES-T22, RES-T24, RES-T25 | Exercise both cancellation roles, compare availability before and after, rebook and check rejected transitions against stored history. | Passed |
| AC-04 — Count booked rooms and calculate booking totals | DB05, DB07, RES-T03, RES-T14, OCC-T02–OCC-T04 | Compare GET /api/occupancy with manual seed counts using arrival ≤ date < departure. Check nights × snapshot rate and preservation after rate edits. | Passed |
| AC-05 — Authorization | AUTH-T01–T15, GST-T01–T02, ROOM-T01–T04, RES-T01–T02, RES-T24–T25, CAL-T01, OCC-T01, RES-M06 | Compare API role enforcement with visible reservation controls. | Listed checks passed. Full UI permission coverage remains unverified. |
| AC-06 — Core workflow | ROOM-T05–T16, GST-T03, GST-T06, RES-T03, RES-T15–T18, RES-T24–T25, CAL-T01–T05, OCC-T01–T05, RES-M01–RES-M06 | Combine module assertions and reservation screenshots. | Component evidence only. The full workflow, including preview and live front-desk actions, was not recorded end to end. |
| AC-07 — Guest identity and information | GST-T01–T06, SEC-G01–SEC-G03, RES-T04, RES-T06–T08, RES-T15–T16, CAL-T02 | Check required fields, masking, shared contacts, duplicate warnings, stale edits, history and eligibility. | Listed checks passed. Complete document-format coverage and infrastructure log privacy remain unverified. |

The [manual report](manual-testing-report.md) supplies RES-M01 through RES-M07. Its seven results are separate from the 114 Jest cases.

| Project requirements | Evidence |
|---|---|
| FR-01, NFR-01 — Staff access and security | AUTH-T01–T18 and role checks under AC-05 |
| FR-02, FR-04, BR-01–BR-03 — Inventory and availability | ROOM-T01–T17, DB04.01–DB04.05, RES-T10–T13, RES-T26 |
| FR-03, BR-08 — Guest records | GST-T01–T06 and SEC-G01–SEC-G03 |
| FR-05, FR-06, FR-09, BR-04–BR-06, NFR-02 — Booking integrity and audit events | DB01–DB09, RES-T01–T26 |
| FR-07, FR-08, BR-07 — Reservation views and occupancy | RES-T15–T18, CAL-T01–T05, OCC-T01–T05 |
| NFR-03 — Usability and errors | [Browser notes](../testing.md) and RES-M01–RES-M07. RES-M07 is a partial pass. |
| NFR-04 — Maintainability and repeatability | [Project structure](../../README.md#12-project-structure), shared setup and repeated runs in section 7 |
| NFR-05, DR-01–DR-03 — Reproducibility and privacy | [Setup and reset](../../README.md#6-database-setup-and-reset), [sample accounts](../../README.md#8-sample-staff-credentials), [fixtures](../../README.md#9-demonstration-data), ROOM-T14, GST-T03 and section 8. Jest does not exercise development reset. |

## 7. Final Test Execution Summary

The recorded pre-maintenance execution of `npm test` from `backend/` on December 26, 2026 used Node.js 24.14.0 and the isolated test database.

```text
Test Suites: 8 passed, 8 total
Tests:       114 passed, 114 total
Snapshots:   0 total
Time:        17.058 s, estimated 19 s
Ran all test suites.
```

| Metric | Result |
|---|---:|
| Test suites | 8 |
| Passed suites | 8 |
| Total tests | 114 |
| Passed tests | 114 |
| Failed tests | 0 |
| Skipped tests | 0 |
| Snapshots | 0 |
| Pass rate | 100% |
| Execution time | 17.058 seconds |

| Module | Total | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| Database Integration | 34 | 34 | 0 | 0 |
| Authentication | 18 | 18 | 0 | 0 |
| Guests Management | 6 | 6 | 0 | 0 |
| Rooms Management and Availability | 17 | 17 | 0 | 0 |
| Reservations Management | 26 | 26 | 0 | 0 |
| Reservation Calendar | 5 | 5 | 0 | 0 |
| Occupancy Reports | 5 | 5 | 0 | 0 |
| Guest security | 3 | 3 | 0 | 0 |
| **Total** | **114** | **114** | **0** | **0** |

### SEC-G01 synchronization correction and repeat verification

A reported 113/114 run failed to observe the waiting guest request. A two-connection check on `hotel_reservation_test` reproduced the cause. A transaction that had already read `pg_stat_activity` could not see a newly opened connection until the transaction ended. Repeated reads could therefore miss the HTTP writer even while it waited.

SEC-G01 now reads live `pg_locks` entries, matches the granted and waiting two-key advisory locks by database and both keys, and checks that the first backend blocks a distinct waiter. Polling limits are unchanged. The test commits only after observing that wait, then checks HTTP 409 and one stored row before explicit confirmation returns HTTP 201 and two rows. Cleanup releases the first connection and awaits the request even on the rollback path. Application locking and normalization were unchanged.

| Consecutive runs on December 26, 2026 | Result | Jest durations in order |
|---|---|---|
| SEC-G01 only | 5/5 passed, two unrelated cases filtered per run | 2.849, 2.860, 2.605, 2.720, 2.631 s |
| Full `npm test` | 3/3 passed, each with 8 suites and 114 tests, zero skipped | 17.991, 18.513, 17.058 s |

A final database check found zero remaining guest security fixtures.

## 8. Database Isolation and Cleanup

### Safeguards verified in source

The suites override the database name before loading the pool and check `current_database()` against `hotel_reservation_test` before migration or fixture writes. This keeps automated setup and mutations off development and production data. Migrations and repeatable seed data can persist outside case rollbacks.

- Database cases start transactions and roll back open work. The two-session case explicitly removes the committed winner's event and reservation.
- Authentication, guest, room, calendar and occupancy suites roll back their enclosing transactions. Guest and room cases also roll back to per-case savepoints.
- Guest security cases use committed temporary records and independent connections. Cleanup targets the unique per-case guest name and temporary staff IDs.
- Reservation operations use the pool so committed staff, guest and room fixtures are visible to independent transactions. Cleanup deletes events before reservations, then removes the temporary room and guest and checks for remaining records. Suite teardown checks the number of temporary staff deleted. Clients are released and pools closed.

### Earlier execution and inspection evidence

A previous backend run reported zero matching temporary guests, rooms and staff after cleanup.

The earlier database record dated December 24, 2026 documents local PostgreSQL 17.12, a successful initial migration into an existing development database with no public tables, and separate creation, migration and seeding of the test database. These historical findings describe the schema at that time. Guest identity fields have since expanded the guest table.

- The development catalog comparison using `database/verify.sql` matched all 37 column definitions, including names, types, lengths, precision, nullability and expressions. Counts were users 6, room_types 3, rooms 6, guests 5, reservations 11 and reservation_events 6.
- The inspection recorded six ALWAYS identity primary keys, four unique keys, five restrictive foreign keys with default update behavior, the documented checks, four now() defaults, true and confirmed defaults, two stored pricing expressions and a partial half-open GiST exclusion. All 16 indexes were present, including five explicit indexes.
- A seed rerun skipped existing fixture references. Readback found eight rooms, eight guests, 16 reservations, two cancellations, 24 events and zero latest-event mismatches. Both bcrypt comparisons succeeded.
- The first database-only run passed 33 of 34 cases. Updating all reservations to one missing room triggered overlap error 23P01 before foreign-key validation. Targeting a single row isolated 23503. Both subsequent runs passed 34 of 34 with no skips. These historical runs are excluded from Section 7.

### Security verification on December 26, 2026

Headless Chrome used the local Vite client and Express API with temporary staff and guest records in `hotel_reservation_test`. The initial page-load attempt timed out. The retry passed these checks and the temporary rows were deleted.

- The login form displayed the 72-byte error for a multibyte password exceeding the limit. Room search retained 255 characters from a 256-character input.
- A Receptionist saw the address error at 501 characters. A 500-character edit reached the duplicate warning. Explicit confirmation saved a second matching passport, verified in PostgreSQL.
- A concurrent database update caused a stale form to show the reopen-and-retry message. A Manager could view the guest list without Add or Edit controls.

The browser checks are separate from the Jest totals. Code review confirmed that new seed and dummy hashes share the cost-12 password helper. Existing accounts are not automatically rehashed.

### Dependency audits

| npm audit scope | Backend | Frontend |
|---|---:|---:|
| Production (`--omit=dev`) | 0 | 0 |
| Full (`--include=dev`) | 18 moderate | 0 |

The backend findings are in the Jest development chain, including glob, minimatch and test-exclude. npm proposed Jest 30.4.2, outside the declared `^30.5.2` range. No compatible fix was verified. Jest was retained and no forced changes were made. These counts reflect the registry at audit time.

## 9. Testing Limitations

The original SE-07 brief was unavailable in the repository. Traceability uses the finalized project requirements. AUTH-T11 exercises the actual Manager-only occupancy route. JWT revocations and login rate limits are held in memory and do not survive process restarts or synchronize across instances. Clients omitting `X-Guest-Version` cannot detect edits made before their PATCH request.

Manager and Receptionist dashboards, advanced analytics, additional estimated revenue reporting, PDF and CSV exports, Health Check, frontend rendering and responsiveness, and FullCalendar visual interactions fall outside this suite. They require separate manual verification where applicable. The [manual reservation report](manual-testing-report.md) separately records six passes and one partial pass. The 360 px summary-label wrapping issue remains open. No post-cleanup test run is claimed. Production HTTPS, proxy logging and multi-instance session behaviour were not verified.

The 100% pass rate applies to the 114 executed cases. It does not measure source-code coverage or establish that the application is defect-free.

## 10. Conclusion

The recorded run passed the backend checks mapped to AC-01 through AC-04. Section 6 identifies the limits of the evidence for AC-05 through AC-07. The evidence covers concurrent booking prevention, date boundaries, cancellation and status controls, scheduled occupancy and stored booking totals.
