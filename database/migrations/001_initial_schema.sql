BEGIN;
SET LOCAL search_path = public;

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE users (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name varchar(100) NOT NULL CHECK (full_name ~ '[^[:space:]]'),
    username varchar(50) NOT NULL UNIQUE CHECK (username ~ '[^[:space:]]'),
    password_hash text NOT NULL CHECK (password_hash ~ '[^[:space:]]'),
    role varchar(20) NOT NULL CHECK (role IN ('receptionist', 'manager')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE room_types (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name varchar(50) NOT NULL UNIQUE CHECK (name ~ '[^[:space:]]'),
    description text
);

CREATE TABLE rooms (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_type_id integer NOT NULL REFERENCES room_types ON DELETE RESTRICT,
    room_number varchar(10) NOT NULL UNIQUE CHECK (room_number ~ '[^[:space:]]'),
    capacity integer NOT NULL CHECK (capacity > 0),
    nightly_rate numeric(10,2) NOT NULL CHECK (nightly_rate > 0 AND nightly_rate <> 'NaN'),
    is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE guests (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name varchar(100) NOT NULL CHECK (full_name ~ '[^[:space:]]'),
    phone varchar(20) NOT NULL CHECK (phone ~ '[^[:space:]]'),
    email varchar(255),
    identity_type varchar(20) NOT NULL CHECK (identity_type IN ('nic', 'passport')),
    identity_number varchar(50) NOT NULL CHECK (identity_number ~ '[^[:space:]]'),
    nationality varchar(100),
    address text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reservations (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking_reference varchar(30) NOT NULL UNIQUE CHECK (booking_reference ~ '[^[:space:]]'),
    room_id integer NOT NULL REFERENCES rooms ON DELETE RESTRICT,
    guest_id integer NOT NULL REFERENCES guests ON DELETE RESTRICT,
    arrival_date date NOT NULL,
    departure_date date NOT NULL,
    nightly_rate_snapshot numeric(10,2) NOT NULL
        CHECK (nightly_rate_snapshot > 0 AND nightly_rate_snapshot <> 'NaN'),
    total_nights integer GENERATED ALWAYS AS (departure_date - arrival_date) STORED NOT NULL,
    total_amount numeric(14,2) GENERATED ALWAYS AS
        ((departure_date - arrival_date) * nightly_rate_snapshot) STORED NOT NULL,
    status varchar(20) NOT NULL DEFAULT 'confirmed'
        CHECK (status IN ('confirmed', 'checked_in', 'checked_out', 'cancelled')),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (isfinite(arrival_date) AND isfinite(departure_date) AND departure_date > arrival_date),
    CONSTRAINT reservations_no_overlap EXCLUDE USING gist (
        room_id WITH =,
        daterange(arrival_date, departure_date, '[)') WITH &&
    ) WHERE (status <> 'cancelled')
);

CREATE TABLE reservation_events (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reservation_id integer NOT NULL REFERENCES reservations ON DELETE RESTRICT,
    actor_id integer NOT NULL REFERENCES users ON DELETE RESTRICT,
    from_status varchar(20),
    to_status varchar(20) NOT NULL,
    occurred_at timestamptz NOT NULL DEFAULT now(),
    CHECK (
        (from_status IS NULL AND to_status = 'confirmed')
        OR (from_status IS NOT NULL AND (
            (from_status = 'confirmed' AND to_status IN ('checked_in', 'cancelled'))
            OR (from_status = 'checked_in' AND to_status = 'checked_out')
        ))
    )
);

CREATE INDEX rooms_room_type_idx ON rooms (room_type_id);
CREATE INDEX reservations_guest_idx ON reservations (guest_id);
CREATE INDEX reservations_arrival_idx ON reservations (arrival_date);
CREATE INDEX reservation_events_history_idx ON reservation_events (reservation_id, id);
CREATE INDEX reservation_events_actor_idx ON reservation_events (actor_id);
COMMIT;
