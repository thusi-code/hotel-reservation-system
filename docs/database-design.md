# Database Design — Hotel Reservation and Check-In System

## 1. Overview

The system uses PostgreSQL as the shared relational database for the local React and Node.js/Express application. The schema supports staff authentication, room administration, guest records, reservations, availability, reservation history and booked-room reporting through six tables and 37 columns. Receptionist and Manager permissions are defined in [permission-matrix.md](permission-matrix.md).

The design is based on the SE-07 task brief and the finalized project requirements. The database name is `hotel_reservation_db`. Table and column names use snake_case.

## 2. Data dictionary

**Conventions:** PK = primary key; FK = foreign key; UNIQUE = unique constraint. Identity columns use `GENERATED ALWAYS AS IDENTITY`. All foreign keys are non-nullable and use `ON DELETE RESTRICT` and the default `ON UPDATE NO ACTION`. Timestamps use `TIMESTAMPTZ`.

### 2.1 `users` — Staff accounts and roles

| Column | PostgreSQL type | Constraints |
|---|---|---|
| id | INTEGER | PK, identity |
| full_name | VARCHAR(100) | NOT NULL, non-blank |
| username | VARCHAR(50) | NOT NULL, UNIQUE, non-blank |
| password_hash | TEXT | NOT NULL, non-blank |
| role | VARCHAR(20) | NOT NULL, CHECK (role IN ('receptionist', 'manager')) |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() |

Only password hashes are stored. Staff access is authenticated by the backend; the stored role determines server-side authorization. Usernames are unique under the database's standard case-sensitive comparison.

### 2.2 `room_types` — Room categories

| Column | PostgreSQL type | Constraints |
|---|---|---|
| id | INTEGER | PK, identity |
| name | VARCHAR(50) | NOT NULL, UNIQUE, non-blank |
| description | TEXT | Nullable |

### 2.3 `rooms` — Individual rooms

| Column | PostgreSQL type | Constraints |
|---|---|---|
| id | INTEGER | PK, identity |
| room_type_id | INTEGER | NOT NULL, FK → room_types.id |
| room_number | VARCHAR(10) | NOT NULL, UNIQUE, non-blank |
| capacity | INTEGER | NOT NULL, CHECK (capacity > 0) |
| nightly_rate | NUMERIC(10,2) | NOT NULL, positive finite value |
| is_active | BOOLEAN | NOT NULL, DEFAULT TRUE |

Capacity and the current nightly rate belong to each individual room. Inactive rooms cannot receive new reservations; deactivation does not alter existing reservations or history.

### 2.4 `guests` — Guest details

| Column | PostgreSQL type | Constraints |
|---|---|---|
| id | INTEGER | PK, identity |
| full_name | VARCHAR(100) | NOT NULL, non-blank |
| phone | VARCHAR(20) | NOT NULL, non-blank |
| email | VARCHAR(255) | Nullable |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() |

Contact details are not unique identifiers because guests may share contact information. Only fictional guest data is used in the prototype.

### 2.5 `reservations` — Booking details and current status

| Column | PostgreSQL type | Constraints |
|---|---|---|
| id | INTEGER | PK, identity |
| booking_reference | VARCHAR(30) | NOT NULL, UNIQUE, non-blank |
| room_id | INTEGER | NOT NULL, FK → rooms.id |
| guest_id | INTEGER | NOT NULL, FK → guests.id |
| arrival_date | DATE | NOT NULL, finite calendar date |
| departure_date | DATE | NOT NULL, finite calendar date; later than arrival_date |
| nightly_rate_snapshot | NUMERIC(10,2) | NOT NULL, positive finite value |
| total_nights | INTEGER | NOT NULL, GENERATED ALWAYS AS (departure_date - arrival_date) STORED |
| total_amount | NUMERIC(14,2) | NOT NULL, GENERATED ALWAYS AS ((departure_date - arrival_date) * nightly_rate_snapshot) STORED |
| status | VARCHAR(20) | NOT NULL, DEFAULT 'confirmed', CHECK (status IN ('confirmed', 'checked_in', 'checked_out', 'cancelled')) |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() |

The backend generates a unique booking reference and reads the current room rate at confirmation. The snapshot, room, guest and dates of a confirmed booking are not editable within the current scope. Generated pricing columns are never supplied by the client; the total is calculated directly from the base columns rather than referencing another generated column.

### 2.6 `reservation_events` — Reservation audit history

| Column | PostgreSQL type | Constraints |
|---|---|---|
| id | INTEGER | PK, identity |
| reservation_id | INTEGER | NOT NULL, FK → reservations.id |
| actor_id | INTEGER | NOT NULL, FK → users.id |
| from_status | VARCHAR(20) | Nullable; restricted by the transition CHECK below |
| to_status | VARCHAR(20) | NOT NULL; restricted by the transition CHECK below |
| occurred_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() |

Each successful booking creation or status transition produces one immutable event. The actor is taken from the authenticated staff identity, not from the request body. No update or delete operations are exposed for events.

The following CHECK restricts event pairs, including the nullable initial state:

```sql
CHECK (
    (from_status IS NULL AND to_status = 'confirmed')
    OR (
        from_status IS NOT NULL
        AND (
            (from_status = 'confirmed'
                AND to_status IN ('checked_in', 'cancelled'))
            OR (from_status = 'checked_in'
                AND to_status = 'checked_out')
        )
    )
)
```

## 3. Entity relationships

| Parent | Child | Foreign key in child | Cardinality (parent : children) |
|---|---|---|---|
| room_types | rooms | room_type_id | 1 : 0..N |
| rooms | reservations | room_id | 1 : 0..N |
| guests | reservations | guest_id | 1 : 0..N |
| reservations | reservation_events | reservation_id | 1 : 1..N |
| users | reservation_events | actor_id | 1 : 0..N |

Every child references exactly one parent through each foreign key. A reservation has at least one event by business rule; the mandatory initial event is enforced by the creation transaction, not by the foreign key alone. There are no many-to-many relationships.

The full attribute-level ERD is maintained separately in `docs/diagrams/`.

## 4. Database integrity and concurrency

### 4.1 Validation constraints

- Apply a non-blank CHECK such as `CHECK (column_name ~ '[^[:space:]]')` to the mandatory text fields identified in the data dictionary. NOT NULL alone does not reject whitespace-only values.
- Apply `CHECK (nightly_rate > 0 AND nightly_rate <> 'NaN'::numeric)` to the room rate and an equivalent constraint to the rate snapshot. Their fixed-precision numeric types also prevent infinite rates.
- Apply the following reservation date constraint:

```sql
CHECK (
    isfinite(arrival_date)
    AND isfinite(departure_date)
    AND departure_date > arrival_date
)
```

The backend must validate calendar dates before running availability or booking queries (BR-01). Date-only inputs and PostgreSQL DATE arithmetic avoid timezone drift.

### 4.2 Availability and overlapping bookings

Reservations use half-open intervals `[arrival_date, departure_date)`. A room is eligible only when active and without a conflicting non-cancelled reservation. Two ranges conflict when the existing arrival is before the requested departure and the existing departure is after the requested arrival (BR-02). Back-to-back bookings are therefore permitted.

Enforce the overlap invariant with a PostgreSQL exclusion constraint rather than relying solely on an application-level availability query:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE reservations
ADD CONSTRAINT reservations_no_overlap
EXCLUDE USING gist (
    room_id WITH =,
    daterange(arrival_date, departure_date, '[)') WITH &&
)
WHERE (status <> 'cancelled');
```

The constraint applies to Confirmed, Checked in and Checked out reservations. Cancelling a reservation removes it from this exclusion constraint's index predicate and releases its dates.

### 4.3 Atomic reservation creation (BR-03, BR-04, BR-06)

Use a single database connection and transaction at PostgreSQL's READ COMMITTED isolation level for each confirmation:

1. Authenticate and authorize the Receptionist; validate the room ID, guest ID and dates.
2. Begin the transaction and acquire a row lock on the selected room using `SELECT ... FOR UPDATE`.
3. Read the locked room's active status and current rate, then recheck availability using a separate query after acquiring the lock.
4. If eligible, insert the reservation with the server-generated booking reference, rate snapshot and Confirmed status.
5. Insert its creation event with `from_status = NULL`, `to_status = 'confirmed'` and the authenticated actor.
6. Commit only when both inserts succeed. Return the stored booking and database-calculated totals after commit.

Room management updates must respect the same row-locking protocol; ordinary updates acquire a conflicting row lock. This serializes confirmation with concurrent rate changes and deactivation. The exclusion constraint remains the final safeguard against overlapping writes. For two otherwise valid simultaneous conflicting requests, exactly one can commit. Roll back on an unavailable room, exclusion violation (SQLSTATE `23P01`) or any failed write; return a clear conflict or validation response rather than a partial booking.

### 4.4 Atomic reservation transitions (BR-05, BR-06)

| From status | To status | Authorized role |
|---|---|---|
| NULL | confirmed | Receptionist (creation only) |
| confirmed | checked_in | Receptionist |
| checked_in | checked_out | Receptionist |
| confirmed | cancelled | Manager |

Checked out and Cancelled are terminal states. The event CHECK validates enum values and transition pairs, but cannot by itself validate the actor's role or the current reservation status.

For every transition, authenticate and authorize the actor, begin a transaction, lock the reservation row with `SELECT ... FOR UPDATE`, and validate the stored current status against the requested transition. Update the status and insert its event on the same connection before committing. On any invalid transition, forbidden action or database error, roll back without changing the status or audit history.

All write paths must preserve consistency between the reservation's current status and its latest event. The event timestamp defaults to transaction time; the backend may explicitly use `clock_timestamp()` at event insertion after locking to capture the actual action time. Use event ID as a stable ordering key within a reservation.

## 5. Reporting and indexing

Guest history, reservation lists and calendars are derived from reservations joined to guests and rooms. The Manager's **Booked room count** for the selected date counts distinct room IDs where `arrival_date <= selected_date AND selected_date < departure_date AND status <> 'cancelled'` (BR-07). Future confirmed, checked-in and checked-out bookings are included; room active status does not filter historical or existing bookings.

Primary key, UNIQUE and exclusion constraints automatically create supporting indexes. Do not duplicate those indexes. Create the following additional indexes in the migration:

| Table | Index columns | Purpose |
|---|---|---|
| rooms | room_type_id | Room type filtering and FK lookups |
| reservations | guest_id | Guest booking history and FK lookups |
| reservations | arrival_date | Date-based reservation queries |
| reservation_events | reservation_id, id | Ordered audit history and FK lookups |
| reservation_events | actor_id | Actor FK lookups |

Index selection is a baseline for the prototype; review query plans if the dataset grows.

## 6. Design rationale and assumptions

- The core entities are separated using a 3NF-based relational design. The rate snapshot deliberately preserves historical pricing; generated totals and the current status are controlled derived or redundant values.
- The prototype uses one role per staff account, one room and one primary guest per reservation, and a single currency. Currency is a project configuration decision, not a separate table or per-booking attribute.
- Username-based login, mandatory guest phone, optional email, integer identity keys, fixed string lengths and currency precision are chosen implementation conventions, not exact formats mandated by SE-07. Values must fit the declared database types.
- Capacity is room metadata; guest-party size validation is not part of the finalized requirements.
- Fixed roles and statuses do not require lookup tables. Availability, occupancy and reports are calculated from existing data. Separate session storage is not needed if stateless authentication is adopted; the authentication implementation must still meet the logout requirement.
- Payments, customer accounts, housekeeping and other out-of-scope modules are excluded. No additional tables are required for the agreed prototype.
- Use parameterized SQL, password hashing, server-side default-deny authorization and environment-managed secrets. Protect audit records against ordinary application updates and deletes.

## 7. Implementation and verification

Maintain repeatable SQL migrations and fictional seed data in the backend. The database environment must permit installation of the `btree_gist` extension. Seed data must satisfy DR-01–DR-03 in [requirements.md](requirements.md), including at least eight rooms, 15 reservations, cancellations, the room 101 January boundary fixture, sample staff credentials and a repeatable reset.

Verify the schema and application against AC-01–AC-06, particularly overlapping and simultaneous confirmations, back-to-back stays, invalid dates, cancellation, unauthorized or invalid transitions, event rollback, price preservation and booked-room count reconciliation. Test results and evidence belong in `docs/testing/`.

**Status:** Finalized design specification. SQL migrations, extension permissions, transaction behavior, constraints and automated API tests have not yet been executed or verified.

## References

- SE-07 Hospitality Room Reservation and Check-In — Candidate Task Brief, sections 2–10 and 12.
- Hotel Project Key Decisions — scope, architecture, implementation priorities and documentation decisions.
- [Project requirements](requirements.md) — FR-01–FR-09, BR-01–BR-07, NFR-01–NFR-05, DR-01–DR-03 and AC-01–AC-06.
- [Role permissions](permission-matrix.md) — role allocation and authorization restrictions.
