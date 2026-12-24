# PostgreSQL integration results

On 2026-12-24 the existing backend pool connected to local PostgreSQL 17.12.
The development database already existed with no public tables. The initial migration
committed successfully. A separate hotel_reservation_test database was created,
migrated and seeded through the test setup.

## Development database inspection

Compared the public catalogs in database/verify.sql with the finalized dictionary.
All 37 names, types, lengths, numeric precision, nullability and expressions matched.
Users, room_types, rooms, guests, reservations and reservation_events had
6, 3, 6, 5, 11 and 6 columns respectively. Verified six ALWAYS identity primary
keys, four unique keys, five restrictive foreign keys with default update behavior,
the documented checks, four now() defaults, true and confirmed defaults, two stored
pricing expressions and the partial half-open GiST exclusion. All 16 indexes were
present, including the five explicit indexes.

Seed and rerun passed. The second invocation skipped all fixture references.
Readback found 8 rooms, 8 guests, 16 reservations, 2 cancellations and 24 events.
Zero latest-event mismatches. Both bcrypt comparisons succeeded.

## Jest results

Run `npm run test:db` from backend with the dedicated database available.
The first run passed 33/34. Updating every reservation to one missing room triggered
23P01 before foreign-key validation. Restricting that test to one row isolated
23503. Both subsequent runs passed **34/34** with no skipped tests.

| ID and coverage | Input and expected result | Observed |
|---|---|---|
| DB01 integrity | Duplicate four unique values, five missing parents and referenced guest deletion fail | 10 passed |
| DB02 validation | Reject nonpositive or NaN rates, zero capacity, invalid role/status and blank phone | 8 passed |
| DB03 BR-05 | Reject six invalid event pairs including NULL to cancelled | 6 passed |
| DB04 BR-01/02 | Reject equal, reversed, impossible and infinite dates and Jan 11–13 overlap | 5 passed |
| DB05 BR-04 | Adjacent stays accepted, 2 × 12.35 gives 24.70, original total remains 160 after rate edit | Passed |
| DB06 BR-02 | Cancelled dates can be reused | Passed |
| DB07 BR-07 | Jan 11, 2027 counts 6 rooms, excluding 104 and 108 | Passed |
| DB08 BR-03 | Rollback after conflict leaves no probe row | Passed |
| DB09 concurrency | Independent second session blocks, then fails with 23P01 after first commit. Verify one winner before removing its event and reservation. | Passed |

These are database checks. API authorization, atomic booking and status workflows,
actor validation and end-to-end acceptance tests remain for backend development.
