require("dotenv").config({ quiet: true });

const fs = require("node:fs");
const path = require("node:path");
const { randomBytes } = require("node:crypto");

const { hashPassword, validPassword } = require("../src/services/password");
const pool = require("../src/config/db");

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

async function seedStaff(client) {
  const accounts = [
    ["manager01", "Hotel Manager", "manager"],
    ["receptionist01", "Alex Reed", "receptionist"],
    ["receptionist02", "Sam Lane", "receptionist"]
  ];

  const passwords = accounts.map(
    ([username]) => process.env["SEED_" + username.toUpperCase() + "_PASSWORD"]
  );

  if (!passwords.every(validPassword)) {
    console.error("Set all three staff seed passwords to 1-72 UTF-8 bytes each.");

    throw Error("Invalid staff configuration");
  }

  await client.query("BEGIN");

  let added = 0;

  try {
    for (const [i, [username, name, role]] of accounts.entries()) {
      const result = await client.query(
        `INSERT INTO users(username, full_name, role, password_hash)
         VALUES ($1,$2,$3,$4) ON CONFLICT (username) DO NOTHING`,
        [username, name, role, await hashPassword(passwords[i])]
      );

      added += result.rowCount;
    }

    await client.query("COMMIT");

    console.log("Staff accounts added:", added);
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  }
}

async function seed(client) {
  const query = (text, values) => client.query(text, values);

  const insert = async (text, values) =>
    (await query(text + " RETURNING id", values)).rows[0].id;

  const refs = Array.from(
    { length: 16 },
    (_, i) => "DEMO-2027-" + (101 + i)
  );

  await query("BEGIN");

  try {
    await query("SELECT pg_advisory_xact_lock(20270110)");

    const existing = await query(
      "SELECT id FROM reservations WHERE booking_reference = ANY($1)",
      [refs]
    );

    if (existing.rowCount === refs.length) {
      await query("COMMIT");

      console.log("All fixture references exist. No changes made.");

      return;
    }

    if (existing.rowCount)
      throw new Error("Partial fixture set. Inspect before reseeding.");

    const actors = {};

    for (const role of ["manager", "receptionist"]) {
      actors[role] = await insert(
        "INSERT INTO users(full_name,username,password_hash,role,created_at) VALUES($1,$2,$3,$4,'2026-12-01')",
        [
          "Demo " + role,
          "demo_" + role,
          await hashPassword(randomBytes(32).toString("hex")),
          role
        ]
      );
    }

    const types = [];

    for (const name of ["Standard", "Deluxe"]) {
      types.push(
        await insert(
          "INSERT INTO room_types(name) VALUES($1)",
          [name]
        )
      );
    }

    const statuses = [
      "confirmed",
      "checked_in",
      "checked_out",
      "cancelled"
    ];

    for (let i = 0; i < 8; i++) {
      const rate = 80 + i * 10;

      const room = await insert(
        "INSERT INTO rooms(room_type_id,room_number,capacity,nightly_rate) VALUES($1,$2,$3,$4)",
        [
          types[i % 2],
          String(101 + i),
          2 + i % 2,
          rate
        ]
      );

      const guest = await insert(
        "INSERT INTO guests(full_name,phone,email,created_at) VALUES($1,$2,$3,'2026-12-02')",
        [
          "Sample Guest " + (i + 1),
          "+1202555010" + i,
          "guest" + i + "@example.invalid"
        ]
      );

      for (const round of [0, 1]) {
        const day = round ? 20 : 10;
        const status = round ? "confirmed" : statuses[i % 4];

        const reservation = await insert(
          `INSERT INTO reservations(booking_reference,room_id,guest_id,arrival_date,departure_date,
            nightly_rate_snapshot,status,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,'2026-12-05 09:00Z')`,
          [
            refs[i + round * 8],
            room,
            guest,
            "2027-01-" + day,
            "2027-01-" + (day + 2),
            rate,
            status
          ]
        );

        const event = (
          from,
          to,
          time,
          actor = actors.receptionist
        ) =>
          query(
            `INSERT INTO reservation_events(reservation_id,actor_id,from_status,to_status,occurred_at)
           VALUES($1,$2,$3,$4,$5)`,
            [reservation, actor, from, to, time]
          );

        await event(null, "confirmed", "2026-12-05 09:00Z");

        if (status === "cancelled") {
          await event(
            "confirmed",
            status,
            "2026-12-08 10:00Z",
            actors.manager
          );
        } else if (status !== "confirmed") {
          await event(
            "confirmed",
            "checked_in",
            "2027-01-10 14:00Z"
          );

          if (status === "checked_out")
            await event(
              "checked_in",
              status,
              "2027-01-12 10:00Z"
            );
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

async function main(action) {
  const client = await pool.connect();

  try {
    const db = (
      await client.query("SELECT current_database() AS name")
    ).rows[0].name;

    console.log("Connected to", db);

    await client.query("SET search_path = public");

    if (action === "verify") {
      for (const result of await client.query(sql("verify.sql")))
        console.table(result.rows);

      return;
    }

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

    if (action === "seed" && process.env.NODE_ENV !== "production")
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