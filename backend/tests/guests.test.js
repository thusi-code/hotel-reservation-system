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
const createApp = require("../src/app");
const { hashPassword } = require("../src/services/password");
const { migrate, seed } = require("../scripts/database");

// Guest API test fixtures
const path = "/api/guests";
const contact = {
  full_name: "  Zoë Test  ",
  phone: " +1 (202) 555-0101 ",
  email: " a@example.invalid ",
  identity_type: "passport",
  identity_number: "N9876541"
};

let db;
let api;
let manager;
let receptionist;
let transactionStarted = false;
let savepointCreated = false;

// Database initialization and staff authentication
beforeAll(async () => {
  db = await pool.connect();
  const check = await db.query("SELECT current_database() AS name");
  expect(check.rows[0].name).toBe("hotel_reservation_test");

  await migrate(db);
  await seed(db);
  await db.query("BEGIN");
  transactionStarted = true;
  api = request(createApp(db));

  const password = randomUUID();
  const hash = await hashPassword(password);

  async function signIn(role) {
    const username = randomUUID();
    await db.query(
      `INSERT INTO users (full_name, username, password_hash, role)
       VALUES ($1, $2, $3, $4)`,
      ["Test " + role, username, hash, role]
    );
    const response = await api.post("/api/auth/login")
      .set("Origin", origin)
      .send({ username, password })
      .expect(200);
    return response.headers["set-cookie"][0].split(";")[0];
  }

  manager = await signIn("manager");
  receptionist = await signIn("receptionist");
}, 30000);

// Test isolation using transaction savepoints
beforeEach(async () => {
  savepointCreated = false;
  if (!db || !transactionStarted) {
    throw new Error("Test database transaction is unavailable");
  }
  await db.query("SAVEPOINT guest_test");
  savepointCreated = true;
});

afterEach(async () => {
  if (db && transactionStarted && savepointCreated) {
    await db.query("ROLLBACK TO SAVEPOINT guest_test");
    await db.query("RELEASE SAVEPOINT guest_test");
    savepointCreated = false;
  }
});

afterAll(async () => {
  try {
    if (db && transactionStarted) await db.query("ROLLBACK");
  } finally {
    db?.release();
    await pool.end();
  }
});

// Authenticated API request helpers
function write(operation, cookie = receptionist) {
  return operation.set("Cookie", cookie).set("Origin", origin);
}

function read(url, cookie = manager) {
  return api.get(url).set("Cookie", cookie).expect("Cache-Control", "no-store");
}

// Authentication requirement tests
test("all guest operations require a session", async () => {
  await api.get(path).expect(401);
  await api.get(path + "/1").expect(401);
  await api.get(path + "/1/reservations").expect(401);
  await api.post(path).send(contact).expect(401);
  await api.patch(path + "/1").send(contact).expect(401);
});

// Role-based authorization and trusted origin tests
test("manager writes and untrusted origins leave guests unchanged", async () => {
  const before = (await read(path).expect(200)).body.data.guests;
  expect(before.length).toBeGreaterThan(0);
  const url = path + "/" + before[0].id;

  await write(api.post(path), manager).send(contact).expect(403);
  await write(api.patch(url), manager).send({ full_name: "Unauthorized Change" }).expect(403);
  await api.post(path).set("Cookie", receptionist).send(contact).expect(403);
  await api.patch(url).set("Cookie", receptionist).set("Origin", "https://other.invalid")
    .send({ phone: "0123456789" }).expect(403);

  expect((await read(path).expect(200)).body.data.guests).toEqual(before);
});

// Guest registration, search, privacy and update tests
test("registration, shared contacts, literal searches and partial edits", async () => {
  const create = async body => {
    const response = await write(api.post(path)).send(body);
    if (response.status !== 201) {
      console.log("Guest API Error:", response.body);
    }
    expect(response.status).toBe(201);
    return response;
  };

  const { guest } = (await create(contact)).body.data;
  expect(guest).toMatchObject({
    id: expect.any(Number),
    created_at: expect.any(String),
    full_name: "Zoë Test",
    phone: "+1 (202) 555-0101",
    email: "a@example.invalid",
    identity_type: contact.identity_type
  });

  const persisted = await db.query(
    `SELECT full_name, phone, email, identity_type, identity_number
     FROM guests WHERE id = $1`,
    [guest.id]
  );

  expect(persisted.rows).toEqual([{
    full_name: "Zoë Test",
    phone: "+1 (202) 555-0101",
    email: "a@example.invalid",
    identity_type: contact.identity_type,
    identity_number: contact.identity_number
  }]);

  const duplicate = (await create({
    ...contact,
    identity_number: "N9876542"
  })).body.data.guest;

  expect(duplicate.id).not.toBe(guest.id);
  expect(duplicate.phone).toBe(guest.phone);
  expect(duplicate.email).toBe(guest.email);

  const noEmail = await create({
    full_name: "Example",
    phone: "0123456789",
    identity_type: "passport",
    identity_number: "N9876543"
  });

  expect(noEmail.body.data.guest.email).toBeNull();

  for (const search of ["zO", "555-0101", "A@EXAMPLE.INVALID"]) {
    const result = await read(path, receptionist).query({ search }).expect(200);
    const ids = result.body.data.guests.map(item => item.id);
    expect(ids).toEqual(expect.arrayContaining([duplicate.id, guest.id]));

    for (const item of result.body.data.guests.filter(item => [guest.id, duplicate.id].includes(item.id))) {
      const original = item.id === guest.id ? contact.identity_number : "N9876542";
      expect(item.identity_number).not.toBe(original);
    }
  }

  const literal = await read(path).query({ search: "%_%" }).expect(200);
  expect(literal.body.data.guests).toEqual([]);

  const url = path + "/" + guest.id;
  const saved = await write(api.patch(url)).send({ phone: " 012345 " }).expect(200);

  expect(saved.body.data.guest).toMatchObject({
    id: guest.id,
    full_name: "Zoë Test",
    phone: "012345",
    email: "a@example.invalid",
    identity_type: contact.identity_type
  });

  await write(api.patch(url)).send({ email: " " }).expect(200);

  for (const cookie of [manager, receptionist]) {
    const details = await read(url, cookie).expect(200);
    expect(details.body.data.guest).toMatchObject({
      id: guest.id,
      full_name: "Zoë Test",
      phone: "012345",
      email: null,
      identity_type: contact.identity_type,
      identity_number: contact.identity_number
    });

    const history = await read(url + "/reservations", cookie).expect(200);
    expect(history.body.data.reservations).toEqual([]);
  }

  const updated = await db.query(
    `SELECT full_name, phone, email, identity_type, identity_number
     FROM guests WHERE id = $1`,
    [guest.id]
  );

  expect(updated.rows).toEqual([{
    full_name: "Zoë Test",
    phone: "012345",
    email: null,
    identity_type: contact.identity_type,
    identity_number: contact.identity_number
  }]);
});

// Guest identifier and query parameter validation tests
test("invalid IDs, missing guests and unsupported queries", async () => {
  for (const id of ["0", "-1", "1.2", "01", "2147483648", "abc"]) {
    await read(path + "/" + id).expect(400);
    await read(path + "/" + id + "/reservations").expect(400);
    await write(api.patch(path + "/" + id)).send({ phone: "0123456789" }).expect(400);
  }

  const missing = path + "/2147483647";
  await read(missing).expect(404);
  await read(missing + "/reservations").expect(404);
  await write(api.patch(missing)).send({ full_name: "Missing Guest" }).expect(404);
  await read(path + "?role=manager").expect(400);
  await read(path + "?search=a&search=b").expect(400);
  await read(path).query({ search: "x".repeat(256) }).expect(400);
});

// Guest input validation and database integrity tests
test("invalid input cannot create or modify guests", async () => {
  const before = (await read(path).expect(200)).body.data.guests;
  expect(before.length).toBeGreaterThan(0);
  const url = path + "/" + before[0].id;
  const databaseBefore = await db.query("SELECT * FROM guests ORDER BY id");

  for (const invalid of [
    { full_name: " " },
    { full_name: "x".repeat(101) },
    { phone: null },
    { phone: " " },
    { phone: "abc" },
    { phone: "1".repeat(21) },
    { email: "bad@" },
    { email: "x".repeat(252) + "@a.bc" },
    { email: 42 },
    { identity_type: "invalid" },
    { identity_number: " " },
    { identity_number: null },
    { identity_number: "X".repeat(51) },
    { id: 123 },
    { created_at: "2020-01-01" },
    { role: "manager" }
  ]) {
    await write(api.post(path)).send({ ...contact, ...invalid }).expect(400);
    await write(api.patch(url)).send(invalid).expect(400);
  }

  for (const field of ["full_name", "phone", "identity_type", "identity_number"]) {
    const incomplete = { ...contact };
    delete incomplete[field];
    await write(api.post(path)).send(incomplete).expect(400);
  }

  await write(api.patch(url)).send({}).expect(400);
  expect((await read(path).expect(200)).body.data.guests).toEqual(before);

  const databaseAfter = await db.query("SELECT * FROM guests ORDER BY id");
  expect(databaseAfter.rows).toEqual(databaseBefore.rows);
});

// Reservation history and historical pricing preservation tests
test("seed history retains all statuses, stored prices and dates after edits", async () => {
  const { rows } = await db.query(
    `SELECT guest_id, room_id, booking_reference, status, nightly_rate_snapshot, total_amount
     FROM reservations
     WHERE booking_reference IN ('DEMO-2027-101', 'DEMO-2027-102', 'DEMO-2027-103', 'DEMO-2027-104')`
  );

  expect(rows).toHaveLength(4);
  expect(rows.map(row => row.status).sort()).toEqual([
    "cancelled", "checked_in", "checked_out", "confirmed"
  ]);

  for (const row of rows) {
    const url = path + "/" + row.guest_id;
    const history = url + "/reservations";
    const before = (await read(history).expect(200)).body.data.reservations;

    const expected = await db.query(
      `SELECT booking_reference
       FROM reservations
       WHERE guest_id = $1
       ORDER BY arrival_date DESC, id DESC`,
      [row.guest_id]
    );

    expect(before.map(stay => stay.booking_reference)).toEqual(
      expected.rows.map(stay => stay.booking_reference)
    );

    const seeded = before.find(stay => stay.booking_reference === row.booking_reference);

    expect(seeded).toEqual({
      booking_reference: row.booking_reference,
      status: row.status,
      nightly_rate_snapshot: row.nightly_rate_snapshot,
      total_amount: row.total_amount,
      arrival_date: "2027-01-10",
      departure_date: "2027-01-12",
      total_nights: 2,
      room_number: expect.any(String),
      room_type_name: expect.any(String)
    });

    await db.query(
      "UPDATE rooms SET nightly_rate = 999, is_active = false WHERE id = $1",
      [row.room_id]
    );

    await write(api.patch(url)).send({ full_name: "Changed Example" }).expect(200);

    const after = await read(history, receptionist).expect(200);
    expect(after.body.data.reservations).toEqual(before);
  }
});