require("dotenv").config({ quiet: true });

// Isolated test database configuration
const TEST_DATABASE = "hotel_reservation_test";
process.env.DB_NAME = TEST_DATABASE;

const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const pool = require("../src/config/db");
const { migrate, seed } = require("../scripts/database");

let client;
let fixtureIds;

// Test database safety and transaction helpers
async function verifyTestDatabase(connection) {
  const { rows } = await connection.query("SELECT current_database() AS name");
  expect(rows[0].name).toBe(TEST_DATABASE);
}

async function rollbackIfOpen(connection) {
  if (connection && connection.getTransactionStatus() !== "I") {
    await connection.query("ROLLBACK");
  }
}

// Database initialization and test fixture preparation
beforeAll(async () => {
  client = await pool.connect();
  await verifyTestDatabase(client);
  await migrate(client);
  await seed(client);

  const { rows } = await client.query(`
    SELECT r.id AS reservations, r.guest_id AS guests, r.room_id AS rooms,
           room.room_type_id AS room_types, e.id AS reservation_events,
           e.actor_id AS users
    FROM reservations AS r
    JOIN rooms AS room ON room.id = r.room_id
    JOIN reservation_events AS e ON e.reservation_id = r.id
    WHERE r.booking_reference = 'DEMO-2027-101'
      AND room.room_number = '101'
      AND e.from_status IS NULL
  `);
  expect(rows).toHaveLength(1);
  fixtureIds = rows[0];
}, 30000);

// Test transaction isolation and resource cleanup
beforeEach(() => client.query("BEGIN"));
afterEach(() => rollbackIfOpen(client));

afterAll(async () => {
  client?.release();
  await pool.end();
});

// Database assertion and test data helpers
function expectDatabaseError(operation, code, constraint) {
  const expected = constraint ? { code, constraint } : { code };
  return expect(operation).rejects.toMatchObject(expected);
}

function insertReservation(
  arrival,
  departure,
  { reference = randomUUID().slice(0, 24), connection = client } = {},
) {
  return connection.query(
    `INSERT INTO reservations (
       booking_reference, room_id, guest_id, arrival_date, departure_date, nightly_rate_snapshot
     )
     VALUES ($1, $2, $3, $4, $5, 12.35)
     RETURNING id, booking_reference, total_nights, total_amount, status`,
    [reference, fixtureIds.rooms, fixtureIds.guests, arrival, departure],
  );
}

function insertEvent(reservationId, fromStatus, toStatus) {
  return client.query(
    `INSERT INTO reservation_events (reservation_id, actor_id, from_status, to_status)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [reservationId, fixtureIds.users, fromStatus, toStatus],
  );
}


// Unique constraint tests
describe("Unique constraints", () => {
  test("rejects duplicate users.username", async () => {
    const usernameA = randomUUID();
    const usernameB = randomUUID();

    const first = await client.query(
      `INSERT INTO users (full_name, username, password_hash, role)
       SELECT 'Test User A', $1, password_hash, 'receptionist'
       FROM users WHERE id = $2
       RETURNING id, username`,
      [usernameA, fixtureIds.users],
    );

    const second = await client.query(
      `INSERT INTO users (full_name, username, password_hash, role)
       SELECT 'Test User B', $1, password_hash, 'manager'
       FROM users WHERE id = $2
       RETURNING id, username`,
      [usernameB, fixtureIds.users],
    );

    expect(first.rowCount).toBe(1);
    expect(second.rowCount).toBe(1);
    expect(first.rows[0].id).not.toBe(second.rows[0].id);
    expect(first.rows[0].username).not.toBe(second.rows[0].username);

    await expectDatabaseError(
      client.query(
        "UPDATE users SET username = $1 WHERE id = $2",
        [first.rows[0].username, second.rows[0].id],
      ),
      "23505",
      "users_username_key",
    );
  });

  test.each([
    ["rooms", "room_number", "102"],
    ["room_types", "name", "Deluxe"],
    ["reservations", "booking_reference", "DEMO-2027-102"],
  ])("rejects duplicate %s.%s", async (table, column, duplicate) => {
    await expectDatabaseError(
      client.query(`UPDATE ${table} SET ${column} = $1 WHERE id = $2`, [
        duplicate,
        fixtureIds[table],
      ]),
      "23505",
      `${table}_${column}_key`,
    );
  });
});

// Foreign key and referential integrity tests
describe("Referential integrity", () => {
  test.each([
    ["rooms", "room_type_id"],
    ["reservations", "room_id"],
    ["reservations", "guest_id"],
    ["reservation_events", "reservation_id"],
    ["reservation_events", "actor_id"],
  ])("rejects a missing parent for %s.%s", async (table, column) => {
    await expectDatabaseError(
      client.query(`UPDATE ${table} SET ${column} = -1 WHERE id = $1`, [
        fixtureIds[table],
      ]),
      "23503",
      `${table}_${column}_fkey`,
    );
  });

  test("prevents deletion of a guest with a reservation", async () => {
    await expectDatabaseError(
      client.query("DELETE FROM guests WHERE id = $1", [fixtureIds.guests]),
      "23503",
      "reservations_guest_id_fkey",
    );
  });
});

// Database column validation tests
describe("Column validation", () => {
  test.each([
    ["rooms", "capacity", 0],
    ["rooms", "nightly_rate", -1],
    ["rooms", "nightly_rate", "NaN"],
    ["reservations", "nightly_rate_snapshot", 0],
    ["reservations", "nightly_rate_snapshot", "NaN"],
    ["reservations", "status", "pending"],
    ["users", "role", "admin"],
    ["guests", "phone", "  "],
  ])("rejects %s.%s set to %j", async (table, column, value) => {
    await expectDatabaseError(
      client.query(`UPDATE ${table} SET ${column} = $1 WHERE id = $2`, [
        value,
        fixtureIds[table],
      ]),
      "23514",
      `${table}_${column}_check`,
    );
  });
});

// Reservation event and status transition tests
describe("Reservation events", () => {
  test.each([
    [null, "cancelled"],
    ["confirmed", "checked_out"],
    ["checked_in", "cancelled"],
    ["checked_out", "confirmed"],
    ["cancelled", "checked_in"],
    ["confirmed", "unknown"],
  ])("rejects transition from %s to %s", async (fromStatus, toStatus) => {
    await expectDatabaseError(
      insertEvent(fixtureIds.reservations, fromStatus, toStatus),
      "23514",
      "reservation_events_check",
    );
  });
});

// Reservation date validation, pricing and occupancy tests
describe("Reservation dates, pricing and occupancy", () => {
  test.each([
    ["2027-01-12", "2027-01-12", "23514", "reservations_check"],
    ["2027-01-13", "2027-01-12", "23514", "reservations_check"],
    ["2027-02-29", "2027-03-01", "22008", undefined],
    ["2027-01-12", "infinity", "22008", undefined],
    ["2027-01-11", "2027-01-13", "23P01", "reservations_no_overlap"],
  ])(
    "rejects a stay from %s to %s",
    async (arrival, departure, code, constraint) => {
      await expectDatabaseError(
        insertReservation(arrival, departure),
        code,
        constraint,
      );
    },
  );

  test("accepts adjacent stays, generates totals and preserves the original price", async () => {
    await insertReservation("2027-01-08", "2027-01-10");
    const adjacent = await insertReservation("2027-01-12", "2027-01-14");
    expect(adjacent.rows[0]).toMatchObject({
      total_nights: 2,
      total_amount: "24.70",
      status: "confirmed",
    });

    await client.query("UPDATE rooms SET nightly_rate = 999 WHERE id = $1", [
      fixtureIds.rooms,
    ]);
    const original = await client.query(
      `SELECT nightly_rate_snapshot, total_amount
       FROM reservations
       WHERE id = $1`,
      [fixtureIds.reservations],
    );
    expect(original.rows[0]).toEqual({
      nightly_rate_snapshot: "80.00",
      total_amount: "160.00",
    });
  });

  test("allows rebooking the dates of a cancelled reservation", async () => {
    await client.query(
      "UPDATE reservations SET status = 'cancelled' WHERE id = $1",
      [fixtureIds.reservations],
    );
    const replacement = await insertReservation("2027-01-10", "2027-01-12");
    expect(replacement.rowCount).toBe(1);
  });

  test("counts six distinct booked rooms on January 11, 2027", async () => {
    const { rows } = await client.query(`
      SELECT count(DISTINCT room_id)::int AS booked
      FROM reservations
      WHERE arrival_date <= '2027-01-11'
        AND departure_date > '2027-01-11'
        AND status <> 'cancelled'
    `);
    expect(rows[0].booked).toBe(6);
  });
});

// Concurrency synchronization and committed test data cleanup
async function waitForBlockedInsert(processId) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const { rows } = await client.query(
      "SELECT pg_backend_pid() = ANY(pg_blocking_pids($1)) AS blocked",
      [processId],
    );
    if (rows[0].blocked) return;
    await delay(10);
  }
  throw new Error(
    "The competing insert did not wait for the first transaction",
  );
}

async function removeCommittedBooking(reservationId, eventId) {
  await client.query("BEGIN");
  await client.query(
    "DELETE FROM reservation_events WHERE id = $1 AND reservation_id = $2",
    [eventId, reservationId],
  );
  await client.query("DELETE FROM reservations WHERE id = $1", [reservationId]);
  await client.query("COMMIT");
}

// Transaction rollback and concurrent booking tests
describe("Transactions and concurrency", () => {
  test("rolls back an earlier insert after an overlapping insert fails", async () => {
    const first = await insertReservation("2027-01-12", "2027-01-14");
    await expectDatabaseError(
      insertReservation("2027-01-13", "2027-01-15"),
      "23P01",
      "reservations_no_overlap",
    );
    await client.query("ROLLBACK");
    const saved = await client.query(
      "SELECT id FROM reservations WHERE id = $1",
      [first.rows[0].id],
    );
    expect(saved.rowCount).toBe(0);
  });

  test("blocks a competing insert and rejects it after the first booking commits", async () => {
    const competitor = await pool.connect();
    const arrival = "2099-01-10";
    const departure = "2099-01-12";
    const reference = randomUUID().slice(0, 24);
    const competingReference = reference + "-other";
    let committed = false;
    let winner;
    let eventId;

    try {
      await verifyTestDatabase(competitor);
      expect(competitor.processID).not.toBe(client.processID);
      await competitor.query("BEGIN");
      await competitor.query("SET LOCAL statement_timeout = '5s'");

      const result = await insertReservation(arrival, departure, { reference });
      winner = result.rows[0];
      const event = await insertEvent(winner.id, null, "confirmed");
      eventId = event.rows[0].id;

      const pending = insertReservation(arrival, departure, {
        connection: competitor,
        reference: competingReference,
      }).catch((error) => error);

      await waitForBlockedInsert(competitor.processID);
      await client.query("COMMIT");
      committed = true;
      expect(await pending).toMatchObject({
        code: "23P01",
        constraint: "reservations_no_overlap",
      });

      const saved = await client.query(
        `SELECT booking_reference FROM reservations
         WHERE booking_reference IN ($1, $2)`,
        [reference, competingReference],
      );
      expect(saved.rows).toEqual([{ booking_reference: reference }]);
    } finally {
      // Release the lock before waiting for the competing session to finish.
      try {
        await rollbackIfOpen(client);
        await rollbackIfOpen(competitor);
      } finally {
        competitor.release(true);
        if (committed) await removeCommittedBooking(winner.id, eventId);
      }
    }
  }, 15000);
});