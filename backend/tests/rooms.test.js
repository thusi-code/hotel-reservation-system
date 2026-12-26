const { integration, day } = require("./integration");

// Test setup and shared constants
const app = integration();
const types = "/room-types";
const rooms = "/rooms";
const availability = rooms + "/availability";
const missing = 2147483647;

let room, input;

// Test fixture initialization and isolation
beforeEach(async () => {
  await app.db.query("SAVEPOINT inventory");

  room = (
    await app.db.query("SELECT * FROM rooms WHERE room_number='101'")
  ).rows[0];

  input = {
    room_number: "Test501",
    capacity: 2,
    nightly_rate: "45.25",
    room_type_id: room.room_type_id
  };
});

afterEach(() => app.db.query("ROLLBACK TO SAVEPOINT inventory"));

// Authentication and role-based authorization
test("inventory and availability require login", async () => {
  for (const path of [types, rooms, availability]) await app.api
    .get("/api" + path)
    .expect(401);

  for (const path of [types, rooms]) {
    await app.api.post("/api" + path).expect(401);
    await app.api.patch("/api" + path + "/1").expect(401);
  }
});

test.each(["manager", "receptionist"])(
  "%s reads types, rooms and availability",
  async role => {
    const list = await app.get(types, role).expect(200);

    expect(list.body.data.roomTypes).toContainEqual(
      expect.objectContaining({ id: room.room_type_id })
    );

    const inventory = await app.get(rooms, role).expect(200);

    expect(inventory.body.data.rooms).toContainEqual(
      expect.objectContaining(room)
    );

    await app
      .get(availability, role)
      .query({ arrival: day(1), departure: day(2) })
      .expect(200);
  }
);

test("receptionist cannot create or edit inventory", async () => {
  for (const [path, id, body] of [
    [types, room.room_type_id, { name: "Restricted" }],
    [rooms, room.id, input]
  ]) {
    await app.write("post", path, body, "receptionist").expect(403);

    await app
      .write("patch", path + "/" + id, body, "receptionist")
      .expect(403);
  }

  expect(
    (await app.db.query("SELECT * FROM rooms WHERE id=$1", [room.id])).rows
  ).toEqual([room]);
});

// Room type management and validation
test("manager creates and partially edits a persisted room type", async () => {
  const result = await app
    .write("post", types, {
      name: " Suite Test ",
      description: "Large"
    })
    .expect(201);

  const type = result.body.data.roomType;

  expect(type.name).toBe("Suite Test");

  await app
    .write("patch", types + "/" + type.id, {
      name: "Updated Suite"
    })
    .expect(200);

  expect(
    (await app.db.query("SELECT * FROM room_types WHERE id=$1", [type.id])).rows
  ).toEqual([
    {
      ...type,
      name: "Updated Suite",
      description: "Large"
    }
  ]);
});

test("duplicate type names conflict", async () => {
  await app.write("post", types, { name: "Deluxe" }).expect(409);
});

test("invalid type fields and IDs are rejected", async () => {
  for (const body of [
    {},
    { name: " " },
    { name: "X", description: false },
    { name: "X", extra: true }
  ]) {
    await app.write("post", types, body).expect(400);
  }

  await app.write("patch", types + "/0", { name: "X" }).expect(400);

  await app
    .write("patch", types + "/" + missing, { name: "X" })
    .expect(404);
});

// Room management and validation
test("manager creates a room and partial updates preserve unrelated values", async () => {
  const created = await app.write("post", rooms, input).expect(201);
  const saved = created.body.data.room;

  expect(saved).toMatchObject({
    ...input,
    is_active: true
  });

  const path = rooms + "/" + saved.id;

  await app
    .write("patch", path, {
      capacity: 4,
      nightly_rate: "60.50"
    })
    .expect(200);

  await app.write("patch", path, { is_active: false }).expect(200);

  expect(
    (await app.db.query("SELECT * FROM rooms WHERE id=$1", [saved.id])).rows
  ).toEqual([
    {
      ...input,
      id: saved.id,
      capacity: 4,
      nightly_rate: "60.50",
      is_active: false
    }
  ]);
});

test("duplicate room numbers conflict", async () => {
  await app
    .write("post", rooms, {
      ...input,
      room_number: "101"
    })
    .expect(409);
});

test("unknown room type fails the room insert", async () => {
  await app
    .write("post", rooms, {
      ...input,
      room_type_id: missing
    })
    .expect(400);
});

test("invalid room values and IDs are rejected", async () => {
  for (const changes of [
    { capacity: 0 },
    { nightly_rate: "0.001" },
    { room_number: "" },
    { is_active: 1 },
    { room_type_id: -1 },
    { extra: true }
  ]) {
    await app
      .write("post", rooms, {
        ...input,
        ...changes
      })
      .expect(400);
  }

  await app.write("patch", rooms + "/bad", input).expect(400);
  await app.write("patch", rooms + "/" + missing, input).expect(404);
});

// Room search and combined filtering
test("room search accepts 255 Unicode characters and rejects 256", async () => {
  const search = "😀".repeat(255);
  await app.get(rooms).query({ search }).expect(200);
  await app.get(rooms).query({ search: search + "a" }).expect(400);
});

test("room search combines type and active filters", async () => {
  await app
    .write("post", rooms, {
      ...input,
      is_active: false
    })
    .expect(201);

  const query = {
    search: "test5",
    room_type_id: input.room_type_id,
    is_active: false
  };

  const result = await app.get(rooms).query(query).expect(200);

  expect(result.body.data.rooms).toEqual([
    expect.objectContaining(input)
  ]);

  for (const change of [
    { is_active: true },
    { room_type_id: missing },
    { search: "absent" }
  ]) {
    const filtered = await app
      .get(rooms)
      .query({ ...query, ...change })
      .expect(200);

    expect(filtered.body.data.rooms).toEqual([]);
  }
});

// Shared availability request helper
async function available(arrival, departure, filters = {}) {
  const result = await app
    .get(availability)
    .query({ arrival, departure, ...filters })
    .expect(200);

  return result.body.data.rooms.map(item => item.room_number);
}

// Room availability filtering and active status
test("availability filters by type and excludes inactive rooms", async () => {
  const dates = [day(400), day(401)];
  const filter = { room_type_id: room.room_type_id };

  expect(await available(...dates, filter)).toContain("101");

  expect(
    await available(...dates, { room_type_id: missing })
  ).toEqual([]);

  await app
    .write("patch", rooms + "/" + room.id, {
      is_active: false
    })
    .expect(200);

  expect(await available(...dates, filter)).not.toContain("101");
});

// AC-02: Reservation overlap and date boundary validation
test("AC-02 room 101 conflicts January 11–13, allows 12–14 and rejects 12–12", async () => {
  const year = day(0) <= "2027-01-11" ? 2027 : Number(day(0).slice(0, 4)) + 1;
  const jan = date => year + "-01-" + date;

  if (year !== 2027) {
    await app.db.query(
      "UPDATE reservations SET arrival_date=$1, departure_date=$2 WHERE booking_reference='DEMO-2027-101'",
      [jan(10), jan(12)]
    );
  }

  expect(await available(jan(11), jan(13))).not.toContain("101");
  expect(await available(jan(12), jan(14))).toContain("101");

  await app
    .get(availability)
    .query({
      arrival: jan(12),
      departure: jan(12)
    })
    .expect(400);
});

// Cancelled reservation availability
test("cancelled stays do not block availability", async () => {
  await app.db.query(
    "UPDATE reservations SET arrival_date=$1, departure_date=$2 WHERE booking_reference='DEMO-2027-104'",
    [day(400), day(402)]
  );

  expect(await available(day(400), day(401))).toContain("104");
});

// Availability date range validation
test("availability rejects incomplete, invalid, past and reversed stays", async () => {
  for (const query of [
    {},
    { arrival: day(1) },
    { departure: day(1) },
    { arrival: "2030-02-30", departure: "2030-03-02" },
    { arrival: day(-1), departure: day(1) },
    { arrival: day(2), departure: day(1) }
  ]) {
    await app.get(availability).query(query).expect(400);
  }
});
