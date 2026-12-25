# Database Design — Hotel Reservation and Check-In System

## 1. Overview

The system uses PostgreSQL as the shared relational database for the local React and Node.js/Express application. The schema supports staff authentication, room administration, guest records, reservations, availability, reservation history and booked-room reporting through six tables and 42 columns. Receptionist and Manager permissions are defined in [permission-matrix.md](permission-matrix.md).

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

### 2.4 `guests` — Guest details and identity information

| Column | PostgreSQL type | Constraints |
|---|---|---|
| id | INTEGER | PK, identity |
| full_name | VARCHAR(100) | NOT NULL, non-blank |
| phone | VARCHAR(20) | NOT NULL, non-blank |
| email | VARCHAR(255) | Nullable |
| identity_type | VARCHAR(20) | NOT NULL, CHECK (identity_type IN ('nic', 'passport')) |
| identity_number | VARCHAR(50) | NOT NULL, non-blank |
| nationality | VARCHAR(100) | Nullable |
| address | TEXT | Nullable |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() |

Full name, phone, identity type and identity number are mandatory. Email, nationality and address are optional. Only Receptionists can register or update guests; both roles can view authorized guest details and booking history. Contact details are not unique identifiers because guests may share contact information. Identity numbers are stored as text to preserve letters and leading zeros. Normalize and validate identity values on the server; apply document-specific format validation without assuming a universal passport format. Check potential duplicate identities during registration and updates. Do not impose global passport-number uniqueness without an issuing-country attribute; nationality is not a substitute for issuing country. No additional identity uniqueness constraint is introduced in this version.

The backend sets updated_at on every successful guest update; DEFAULT NOW() alone does not update an existing row. Guest identity is recorded once and reused for reservation operations. Only fictional contact and identity data is used in the prototype. Mask identity numbers in general list views, expose full values only in authorized detail workflows, and exclude them from application logs.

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

Each successful booking creation or status transition produces one immutable event. The actor is taken from the authenticated staff identity, not from the request body. Both Receptionists and Managers can view read-only event history. No manual creation, update or delete operations are exposed for events.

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

Guest validation (BR-08): enforce NOT NULL and non-blank checks on full_name, phone and identity_number, and restrict identity_type to nic or passport. Validate mandatory fields, lengths, phone, optional email and document-specific formats on the server. Reject invalid guest updates without changing stored data. Format validation does not establish document authenticity. Do not store document images.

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

### 4.3 Atomic reservation creation (BR-03, BR-04, BR-06, BR-08)

Use a single database connection and transaction at PostgreSQL's READ COMMITTED isolation level for each confirmation:

1. Authenticate and authorize the Receptionist; validate the room ID, guest ID and dates.
2. Begin the transaction and acquire a row lock on the selected room using `SELECT ... FOR UPDATE`.
3. Read the locked room's active status and current rate, then recheck availability using a separate query after acquiring the lock. Read and validate the selected guest's stored mandatory identity information within the transaction; use a guest row lock (`SELECT ... FOR SHARE`) to prevent concurrent guest updates until confirmation completes. Reject missing or invalid guest records.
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
| confirmed | cancelled | Receptionist or Manager |

Any confirmed reservation may be cancelled by either role. Checked-in, checked-out and already cancelled reservations cannot be cancelled. Checked out and Cancelled are terminal states. The event CHECK validates enum values and transition pairs, but cannot by itself validate the actor's role or the current reservation status.

For every transition, authenticate and authorize the actor, begin a transaction, lock the reservation row with `SELECT ... FOR UPDATE`, and validate the stored current status against the requested transition. For check-in and check-out, read and validate the existing guest identity record within the transaction, without requiring repeated identity entry; lock the guest row for share while validating. Cancellation uses the existing reservation and guest association without requiring additional identity entry or blocking cancellation for identity-format issues. Update the status and insert its event on the same connection before committing. On any invalid transition, forbidden action or database error, roll back without changing the status or audit history.

All write paths must preserve consistency between the reservation's current status and its latest event. The event timestamp defaults to transaction time; the backend may explicitly use `clock_timestamp()` at event insertion after locking to capture the actual action time. Use event ID as a stable ordering key within a reservation.

## 5. Reporting and indexing

Guest history, reservation lists and calendars are derived from reservations joined to guests and rooms and are accessible to both roles. Both roles can view booking costs, search availability, and read reservation event history derived from reservation_events joined to users and reservations, ordered by event ID. General list and report queries must not expose full identity numbers. Occupancy reporting remains Manager-only. The Manager's **Booked room count** for the selected date counts distinct room IDs where `arrival_date <= selected_date AND selected_date < departure_date AND status <> 'cancelled'` (BR-07). Future confirmed, checked-in and checked-out bookings are included; room active status does not filter historical or existing bookings.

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
- Username-based login, mandatory guest name, phone, identity type and identity number, optional email, nationality and address, integer identity keys, fixed string lengths and currency precision are chosen implementation conventions, not exact formats mandated by SE-07. Values must fit the declared database types.
- Both roles may cancel eligible confirmed reservations and view read-only reservation event history. Only Receptionists may register or update guests, create bookings and perform check-in/check-out. Only Managers may administer rooms and room types and access occupancy reports. Authorization is enforced by the backend with default-deny rules, not by role-specific database tables.
- Mandatory guest identity, shared cancellation and shared audit access are intentional prototype design decisions extending the SE-07 brief. Identity document uploads and automated authenticity verification are excluded.
- Capacity is room metadata; guest-party size validation is not part of the finalized requirements.
- Fixed roles and statuses do not require lookup tables. Availability, occupancy and reports are calculated from existing data. Separate session storage is not needed if stateless authentication is adopted; the authentication implementation must still meet the logout requirement.
- Payments, customer accounts, housekeeping and other out-of-scope modules are excluded. No additional tables are required for the agreed prototype.
- Use parameterized SQL, password hashing, server-side default-deny authorization and environment-managed secrets. Protect audit records against ordinary application updates and deletes.

## 7. Implementation and verification

Maintain repeatable SQL migrations and fictional seed data in the backend. The database environment must permit installation of the `btree_gist` extension. Seed data must satisfy DR-01–DR-03 in [requirements.md](requirements.md), including at least eight rooms, 15 reservations, cancellations, the room 101 January boundary fixture, sample staff credentials and a repeatable reset.

Verify the schema and application against AC-01–AC-07, particularly overlapping and simultaneous confirmations, back-to-back stays, invalid dates, cancellation, unauthorized or invalid transitions, event rollback, price preservation and booked-room count reconciliation. Test results and evidence belong in `docs/testing/`.

### 7.1 Guest identity migration

- Back up the existing database and use a new versioned migration; do not drop existing tables or rewrite applied migrations.
- Add the five new guest columns initially allowing NULL for identity_type and identity_number. Backfill existing fictional guests with valid synthetic identity details and initialize updated_at (for example from created_at).
- Validate the backfilled data, then enforce NOT NULL, non-blank and identity-type CHECK constraints and the updated_at default. Perform the migration transactionally and coordinate application deployment so old write paths cannot bypass the new requirements.
- Update seed scripts, the attribute-level ERD, guest APIs, forms, reservation validation and documentation. Preserve guest IDs, reservation references, historical prices and audit records.

### 7.2 Additional verification

- Verify six tables, 42 columns, five foreign keys and the existing overlap exclusion constraint after migration.
- Test missing, blank, invalid and unsupported identity values; valid synthetic NIC and passport records; optional fields; potential duplicate detection; and updated_at changes.
- Verify both roles can view authorized guest identity details, but only Receptionists can register or update them. Verify masking and absence of identity numbers in logs and unauthorized responses.
- Verify reservation confirmation, check-in and check-out use valid stored guest identity information without repeated entry.
- Test cancellation separately as Receptionist and Manager, date release, invalid and repeated transitions, concurrent transitions, atomic rollback and actor/timestamp recording.
- Verify both roles can read event history, neither can modify it, and only Managers can access occupancy reports. Verify Managers cannot create reservations or perform check-in/check-out.
- Confirm unauthorized requests return HTTP 401 or 403 as appropriate and invalid operations leave stored data unchanged.

**Status:** Updated target design specification. The new guest identity migration, revised permissions and associated tests have not been executed or verified as part of this document update. Existing implementation evidence must be reconciled with the revised design before marking it complete.

## References

BR-08 and AC-07 refer to the planned guest identity additions to requirements.md; synchronize that document before implementation sign-off.

- SE-07 Hospitality Room Reservation and Check-In — Candidate Task Brief, sections 2–10 and 12.
- Hotel Project Key Decisions — scope, architecture, implementation priorities and documentation decisions.
- [Project requirements](requirements.md) — FR-01–FR-09, BR-01–BR-08, NFR-01–NFR-05, DR-01–DR-03 and AC-01–AC-07.
- [Role permissions](permission-matrix.md) — role allocation and authorization restrictions.
