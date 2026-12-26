require("dotenv").config({ quiet: true });

const fs = require("node:fs");
const path = require("node:path");
const { lookup } = require("node:dns/promises");
const { isIPv4 } = require("node:net");
const readline = require("node:readline");
const { Client } = require("pg");
const { hashPassword } = require("../src/services/password");
const pool = require("../src/config/db");
const { hotelToday, validateGuest } = require("../src/validation");

const sql = file =>
  fs.readFileSync(path.join(__dirname, "../../database", file), "utf8");

async function migrate(client) {
  const { rows } = await client.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
  );

  if (!rows.length) {
    await client.query(sql("migrations/001_initial_schema.sql"));

    console.log("Applied 001_initial_schema");

    return;
  }

  const names = rows.map(row => row.tablename).sort().join(",");

  if (names !== "guests,reservation_events,reservations,room_types,rooms,users") {
    throw new Error("Unexpected public tables. Inspect the schema before migrating.");
  }

  console.log(
    "Six tables already present. Skipping migration. Use db:verify to inspect definitions."
  );
}

// Public demonstration credentials for local development only.
async function insertStaff(client) {
  const accounts = [
    ["manager01", "Manager 01", "manager", "Manager@01"],
    ["receptionist01", "Receptionist 01", "receptionist", "Receptionist@01"],
    ["receptionist02", "Receptionist 02", "receptionist", "Receptionist@02"]
  ];

  let added = 0;
  for (const [username, name, role, password] of accounts) {
    const result = await client.query(
      `INSERT INTO users(username, full_name, role, password_hash)
       VALUES ($1,$2,$3,$4) ON CONFLICT (username) DO NOTHING`,
      [username, name, role, await hashPassword(password)]
    );
    added += result.rowCount;
  }
  return added;
}

async function seedStaff(client) {
  await client.query("BEGIN");

  try {
    const added = await insertStaff(client);
    await client.query("COMMIT");

    console.log("Staff accounts added:", added);
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  }
}

const guestProfiles = [
  ["Nimali Perera", "198956200123", "Sri Lankan", "14 Lotus Lane, Kandy"],
  ["Oliver Bennett", "GB7024185", "British", "8 Willow Walk, York"],
  ["Kasun Silva", "921230045V", "Sri Lankan", "21 Lake Road, Galle"],
  ["Meera Kapoor", "P8042193", "Indian", null],
  ["Tharushi Fernando", "199660100245", "Sri Lankan", "5 Palm Grove, Matara"],
  ["Ethan Brooks", "AU6041298", "Australian", null],
  ["Ruwan Jayasuriya", "881740032V", null, null],
  ["Hana Mori", "TR5208146", null, null]
];

function guestFixture(i, test) {
  const [name, identity, nationality, address] = guestProfiles[i];
  return {
    full_name: test ? "Sample Guest " + (i + 1) : name,
    phone: "+1202555010" + i,
    email: i === 7 ? null : test ? "guest" + i + "@example.invalid"
      : name.toLowerCase().replace(" ", ".") + "@example.com",
    identity_type: i % 2 ? "passport" : "nic",
    identity_number: test ? (i % 2 ? "N000000" : "19900210000") + i : identity,
    nationality: test ? (i % 2 ? null : "Sri Lankan") : nationality,
    address: test ? (i % 2 ? null : (i + 1) + " Example Lane, Sample Town") : address
  };
}

// Shift calendar labels without depending on the machine's local time zone.
function shiftDate(date, days) {
  const value = new Date(date + "T00:00:00Z");
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function testBookings() {
  const statuses = ["confirmed", "checked_in", "checked_out", "cancelled"];
  return Array.from({ length: 16 }, (_, i) => ({
    room: 101 + i % 8,
    guest: i % 8,
    arrival: i < 8 ? "2027-01-10" : "2027-01-20",
    departure: i < 8 ? "2027-01-12" : "2027-01-22",
    status: i < 8 ? statuses[i % 4] : "confirmed"
  }));
}

function demoBookings(today) {
  function stay(room, guest, start, end, status = "confirmed") {
    return {
      room, guest, status,
      arrival: shiftDate(today, start),
      departure: shiftDate(today, end)
    };
  }

  // Reserve 101 exclusively for the assessment. Rotate its lifecycle slot
  // into the relative schedule as the fixed stay progresses.
  const fixed = {
    room: 101, guest: 0, arrival: "2027-01-10", departure: "2027-01-12",
    status: today >= "2027-01-12" ? "checked_out"
      : today > "2027-01-10" ? "checked_in" : "confirmed"
  };
  return [
    fixed,
    stay(102, 1, -2, 2, "checked_in"),
    stay(103, 2, -3, 0, "checked_out"),
    { ...stay(104, 3, 5, 7, "cancelled"), managerCancellation: true },
    stay(105, 4, 0, 2),
    fixed.status === "checked_in" ? stay(106, 5, 1, 3)
      : stay(106, 5, -1, 3, "checked_in"),
    fixed.status === "checked_out" ? stay(103, 6, 2, 4)
      : stay(103, 6, -9, -6, "checked_out"),
    stay(107, 0, 12, 14, "cancelled"),
    stay(104, 7, 0, 1),
    stay(102, 1, 6, 9),
    stay(103, 2, 8, 10),
    stay(104, 3, 10, 13),
    stay(105, 4, 3, 6),
    stay(106, 5, 7, 9),
    // Independent two-night boundary example with an open adjacent interval.
    stay(107, 6, 10, 12),
    stay(105, 7, 14, 17)
  ];
}

async function seed(client) {
  const query = (text, values) => client.query(text, values);
  const insert = async (text, values) =>
    (await query(text + " RETURNING id", values)).rows[0].id;

  await query("BEGIN");
  try {
    await query("SELECT pg_advisory_xact_lock(20270110)");
    const db = (await query("SELECT current_database() AS name")).rows[0].name;
    const test = db === "hotel_reservation_test";
    if (!test && db !== "hotel_reservation_db") throw Error("Unexpected database");

    const today = hotelToday();
    const bookings = test ? testBookings() : demoBookings(today);
    const refs = bookings.map((_, i) => "DEMO-2027-" + (101 + i));
    const existing = await query(
      `SELECT r.id, r.status,
              array_agg(e.to_status ORDER BY e.id) AS history
       FROM reservations r LEFT JOIN reservation_events e ON e.reservation_id = r.id
       WHERE r.booking_reference = ANY($1) GROUP BY r.id`,
      [refs]
    );
    if (existing.rowCount) {
      const complete = existing.rows.every(({ status, history }) =>
        history[0] === "confirmed" && history.at(-1) === status &&
        history.length === (status === "confirmed" ? 1 : status === "checked_out" ? 3 : 2) &&
        (status !== "checked_out" || history[1] === "checked_in")
      );
      if (existing.rowCount !== refs.length || !complete)
        throw Error("Partial fixture set. Inspect before reseeding.");

      await query("COMMIT");
      console.log("All fixture references exist. No changes made.");
      return;
    }

    await insertStaff(client);
    const { rows } = await query(
      `SELECT username, id FROM users
       WHERE (username = 'manager01' AND role = 'manager')
          OR (username IN ('receptionist01','receptionist02') AND role = 'receptionist')`
    );
    if (rows.length !== 3) throw Error("Unexpected staff roles");
    const actors = Object.fromEntries(rows.map(row => [row.username, row.id]));
    const types = [];
    for (const name of ["Standard", "Deluxe"])
      types.push(await insert("INSERT INTO room_types(name) VALUES($1)", [name]));

    const earliest = bookings.reduce((date, b) => b.arrival < date ? b.arrival : date, today);
    const registered = test ? "2026-12-01 09:00Z" : shiftDate(earliest, -30) + "T09:00:00+05:30";
    const rooms = new Map();
    const guests = [];
    for (let i = 0; i < guestProfiles.length; i++) {
      const number = 101 + i;
      const rate = 80 + i * 10;
      const active = test || number !== 108;
      const id = await insert(
        `INSERT INTO rooms(room_type_id,room_number,capacity,nightly_rate,is_active)
         VALUES($1,$2,$3,$4,$5)`,
        [types[i % 2], String(number), 2 + i % 2, rate, active]
      );
      if (active) rooms.set(number, { id, rate });

      const guest = guestFixture(i, test);
      if (Object.keys(validateGuest(guest)).length) throw Error("Invalid guest fixture");
      guests.push(await insert(
        `INSERT INTO guests(full_name,phone,email,identity_type,identity_number,nationality,address,created_at,updated_at)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$8)`,
        [guest.full_name, guest.phone, guest.email, guest.identity_type,
          guest.identity_number, guest.nationality, guest.address, registered]
      ));
    }

    // Keep test IDs in the original room-by-room insertion order.
    const entries = [...bookings.entries()];
    if (test) entries.sort((a, b) => a[1].room - b[1].room);
    for (const [i, booking] of entries) {
      const { arrival, departure, status, guest } = booking;
      const room = rooms.get(booking.room);
      if (!room) throw Error("Unavailable fixture room");
      const base = arrival < today ? arrival : today;
      const created = test ? "2026-12-05 09:00Z"
        : shiftDate(base, -7 - i) + "T09:00:00+05:30";
      const reservation = await insert(
        `INSERT INTO reservations(booking_reference,room_id,guest_id,arrival_date,departure_date,
           nightly_rate_snapshot,status,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
        [refs[i], room.id, guests[guest], arrival, departure, room.rate, status, created]
      );

      const receptionist = test || i % 2 === 0 ? actors.receptionist01 : actors.receptionist02;
      const event = (from, to, time, actor = receptionist) =>
        query(
          `INSERT INTO reservation_events(reservation_id,actor_id,from_status,to_status,occurred_at)
           VALUES($1,$2,$3,$4,$5)`,
          [reservation, actor, from, to, time]
        );

      await event(null, "confirmed", created);
      if (status === "cancelled") {
        await event("confirmed", status,
          test ? "2026-12-08 10:00Z" : shiftDate(base, -2) + "T10:00:00+05:30",
          test || booking.managerCancellation ? actors.manager01 : receptionist);
      } else if (status !== "confirmed") {
        await event("confirmed", "checked_in",
          test ? "2027-01-10 14:00Z" : arrival + "T14:00:00+05:30");
        if (status === "checked_out") {
          const scheduled = new Date(departure + "T10:00:00+05:30");
          await event("checked_in", status, test ? "2027-01-12 10:00Z"
            : new Date(Math.min(scheduled.getTime(), Date.now())));
        }
      }
    }

    await query("COMMIT");
    console.log("Committed 16 demo bookings and their histories.");
  } catch (error) {
    await query("ROLLBACK");
    throw error;
  }
}

async function verify(client) {
  for (const result of await client.query(sql("verify.sql")))
    console.table(result.rows);
}

const developmentDb = "hotel_reservation_db";

async function confirmReset() {
  if (!process.stdin.isTTY) return false;

  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
  prompt.on("SIGINT", () => prompt.close());
  try {
    prompt.setPrompt(`Permanently delete all data in ${developmentDb}? Type ${developmentDb} to confirm: `);
    prompt.prompt();
    for await (const answer of prompt) return answer === developmentDb;
    return false;
  } finally {
    prompt.close();
  }
}

async function resetDevelopmentDatabase() {
  let step = "checking development settings";
  try {
    const { NODE_ENV, DB_NAME, DB_HOST, DB_USER, DB_PASSWORD, DB_PORT } = process.env;
    if (NODE_ENV !== "development" || DB_NAME !== developmentDb)
      throw Error("Reset requires NODE_ENV=development and DB_NAME=hotel_reservation_db.");

    // Pin both connections to the same validated loopback address.
    const host = DB_HOST === "localhost" ? (await lookup(DB_HOST)).address : DB_HOST;
    if (host !== "::1" && !(isIPv4(host) && host.startsWith("127.")))
      throw Error("Reset requires a local loopback DB_HOST.");

    step = "confirming deletion";
    if (!await confirmReset())
      throw Error("Reset cancelled. Exact confirmation in an interactive terminal is required.");

    const config = {
      host, port: Number(DB_PORT), user: DB_USER, password: DB_PASSWORD,
      connectionTimeoutMillis: 5000, options: "-c search_path=public"
    };
    step = "connecting to postgres";
    const maintenance = new Client({ ...config, database: "postgres" });
    try {
      await maintenance.connect();
      step = "checking database creation privileges";
      const { rows } = await maintenance.query(
        `SELECT rolsuper OR rolcreatedb AS allowed
         FROM pg_catalog.pg_roles WHERE rolname = CURRENT_USER`
      );
      if (!rows[0]?.allowed) throw Error("Database creation privilege required.");

      step = "closing development sessions and dropping the development database";
      // PostgreSQL scopes FORCE to sessions connected to this database only.
      await maintenance.query("DROP DATABASE IF EXISTS hotel_reservation_db WITH (FORCE)");
      step = "creating the development database";
      // PostgreSQL assigns ownership to the configured login by default.
      await maintenance.query("CREATE DATABASE hotel_reservation_db");
    } finally {
      await maintenance.end();
    }

    step = "connecting to the new development database";
    const client = new Client({ ...config, database: developmentDb });
    try {
      await client.connect();
      step = "migrating the development database";
      await migrate(client);
      step = "seeding the development database";
      await seed(client);
      step = "verifying the development database";
      await verify(client);
    } finally {
      await client.end();
    }
    console.log("Development database reset complete.");
  } catch (error) {
    const detail = error.code || (step === "checking development settings" || step === "confirming deletion"
      ? error.message : "Check database permissions and configuration.");
    console.error(`Reset failed while ${step}: ${detail}`);
    process.exitCode = 1;
  }
}

async function main(action) {
  if (action === "reset") return resetDevelopmentDatabase();

  const client = await pool.connect();

  try {
    const db = (
      await client.query("SELECT current_database() AS name")
    ).rows[0].name;

    console.log("Connected to", db);

    await client.query("SET search_path = public");

    if (action === "verify") return await verify(client);

    if (!["hotel_reservation_db", "hotel_reservation_test"].includes(db))
      throw Error("Unexpected database");

    if (action === "migrate")
      return await migrate(client);

    if (
      action === "staff" &&
      ["development", "test"].includes(process.env.NODE_ENV)
    ) {
      return await seedStaff(client);
    }

    if (action === "seed" && ["development", "test"].includes(process.env.NODE_ENV))
      return await seed(client);

    throw Error("Unsupported action or environment");
  } finally {
    client.release();
  }
}

if (require.main === module) {
  main(process.argv[2])
    .catch(error => {
      console.error(
        "Database command failed",
        error.code || "Check configuration and schema"
      );

      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { migrate, seed };
