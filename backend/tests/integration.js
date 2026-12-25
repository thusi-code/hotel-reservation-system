require("dotenv").config({ quiet: true });

const { randomBytes, randomUUID } = require("node:crypto");
const request = require("supertest");

// Test environment configuration
const origin = "https://staff.example.test";

Object.assign(process.env, {
  DB_NAME: "hotel_reservation_test",
  NODE_ENV: "test",
  FRONTEND_ORIGIN: origin,
  JWT_SECRET: randomBytes(32).toString("hex")
});

const pool = require("../src/config/db");
const { migrate, seed } = require("../scripts/database");
const { hashPassword } = require("../src/services/password");
const createApp = require("../src/app");
const { hotelToday } = require("../src/validation");

// Hotel-local date helper
function day(offset) {
  const date = new Date(hotelToday() + "T00:00:00Z");

  date.setUTCDate(date.getUTCDate() + offset);

  return date.toISOString().slice(0, 10);
}

// Shared integration test setup
function integration({ committed = false } = {}) {
  const context = { actors: {} };
  const cookies = {};

  let client, started;

  // Database initialization and isolation
  beforeAll(async () => {
    client = await pool.connect();

    const check = await client.query(
      "SELECT current_database() AS name"
    );

    expect(check.rows[0].name).toBe("hotel_reservation_test");

    await migrate(client);
    await seed(client);

    if (!committed) await client.query("BEGIN");

    started = true;

    context.db = committed ? pool : client;
    context.api = request(createApp(context.db));

    // Temporary staff accounts and authenticated sessions
    const password = randomUUID();
    const hash = await hashPassword(password);

    for (const role of ["manager", "receptionist"]) {
      const username = randomUUID();

      const result = await client.query(
        "INSERT INTO users(full_name, username, role, password_hash) VALUES ($1,$2,$3,$4) RETURNING id",
        ["Test " + role, username, role, hash]
      );

      context.actors[role] = result.rows[0].id;

      const response = await context.api
        .post("/api/auth/login")
        .set("Origin", origin)
        .send({ username, password })
        .expect(200);

      cookies[role] = response.headers["set-cookie"][0].split(";")[0];
    }
  }, 30000);

  // Test data cleanup and database connection release
  afterAll(async () => {
    try {
      if (started && committed) {
        const ids = Object.values(context.actors);

        const removed = await client.query(
          "DELETE FROM users WHERE id = ANY($1)",
          [ids]
        );

        expect(removed.rowCount).toBe(ids.length);
      } else if (started) await client.query("ROLLBACK");
    } finally {
      client?.release();

      await pool.end();
    }
  });

  // Authenticated API request helpers
  context.get = (path, role = "manager") =>
    context.api
      .get("/api" + path)
      .set("Cookie", cookies[role]);

  context.write = (method, path, body, role = "manager") =>
    context.api[method]("/api" + path)
      .set("Origin", origin)
      .set("Cookie", cookies[role])
      .send(body);

  return context;
}

module.exports = { integration, day };