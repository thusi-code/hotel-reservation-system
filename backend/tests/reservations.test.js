const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { integration, day } = require("./integration");

// Test setup and shared constants
const app = integration({ committed: true });
const path = "/reservations";
const desk = "receptionist";
const missing = 2147483647;

const price = {
  nightly_rate_snapshot: "42.35",
  total_nights: 3,
  total_amount: "127.05"
};

let stay, room, guest;

// Test fixture initialization
beforeEach(async () => {
  room = guest = stay = undefined;

  const inserted = await app.db.query(
    `INSERT INTO rooms(room_number,room_type_id,capacity,nightly_rate)
     SELECT $1, room_type_id, 2, 42.35 FROM rooms WHERE room_number='101' RETURNING id,room_number`,
    ["T" + randomUUID().slice(0, 8)]
  );

  room = inserted.rows[0];

  guest = (
    await app.db.query(
      `INSERT INTO guests(full_name,phone,identity_type,identity_number)
     VALUES ('Test Visitor','5550101','passport',$1) RETURNING id`,
      [randomUUID()]
    )
  ).rows[0];

  stay = {
    guest_id: guest.id,
    room_id: room.id,
    arrival_date: day(0),
    departure_date: day(3)
  };
});

// Transactional fixture cleanup
afterEach(async () => {
  if (!room) return;

  const client = await app.db.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      `DELETE FROM reservation_events WHERE reservation_id IN
      (SELECT id FROM reservations WHERE room_id=$1)`,
      [room.id]
    );

    await client.query(
      "DELETE FROM reservations WHERE room_id=$1",
      [room.id]
    );

    await client.query(
      "DELETE FROM rooms WHERE id=$1",
      [room.id]
    );

    if (guest) await client.query(
      "DELETE FROM guests WHERE id=$1",
      [guest.id]
    );

    await client.query("COMMIT");

    const remaining = await client.query(
      `SELECT id FROM rooms WHERE id=$1
      UNION ALL SELECT id FROM guests WHERE id=$2
      UNION ALL SELECT id FROM reservations WHERE room_id=$1`,
      [room.id, guest?.id]
    );

    expect(remaining.rows).toEqual([]);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

// Shared reservation request helpers
const book = (changes = {}, role = desk) =>
  app.write("post", path, { ...stay, ...changes }, role);

const change = (id, status, role = desk) =>
  app.write("post", path + "/" + id + "/transition", { status }, role);

async function create(changes) {
  const response = await book(changes).expect(201);

  return response.body.data.reservation;
}

// Database state and rejected-operation verification
async function state() {
  const result = await app.db.query(
    `SELECT b.*, e.id AS event_id, e.actor_id, e.from_status, e.to_status, e.occurred_at
     FROM reservations b LEFT JOIN reservation_events e ON e.reservation_id=b.id
     WHERE b.room_id=$1 ORDER BY b.id,e.id`,
    [room.id]
  );

  return result.rows;
}

async function rejected(operation, code) {
  const before = await state();
  const response = await operation.expect(code);

  expect(response.body.success).toBe(false);
  expect(await state()).toEqual(before);
}

// Reservation audit history verification
async function history(id, statuses, lastActor = desk) {
  for (const role of [desk, "manager"]) {
    const response = await app
      .get(path + "/" + id + "/events", role)
      .expect(200);

    const events = response.body.data.events;

    expect(events).toHaveLength(statuses.length);

    events.forEach((event, i) => {
      const actor = i === statuses.length - 1 ? lastActor : desk;

      expect(event).toMatchObject({
        from_status: statuses[i - 1] ?? null,
        to_status: statuses[i],
        actor_id: app.actors[actor],
        actor_name: "Test " + actor
      });

      expect(Number.isFinite(Date.parse(event.occurred_at))).toBe(true);

      if (i) {
        expect(event.id).toBeGreaterThan(events[i - 1].id);

        expect(Date.parse(event.occurred_at)).toBeGreaterThanOrEqual(
          Date.parse(events[i - 1].occurred_at)
        );
      }
    });
  }
}

// Authentication and role-based authorization
test("reservation reads and writes require a session", async () => {
  const { id } = await create();

  for (const suffix of ["", "/" + id, "/" + id + "/events"]) {
    await app.api.get("/api" + path + suffix).expect(401);
  }

  await rejected(
    app.api.post("/api" + path).send(stay),
    401
  );

  await rejected(
    app.api
      .post("/api" + path + "/" + id + "/transition")
      .send({ status: "cancelled" }),
    401
  );
});

test("manager cannot create, check in or check out", async () => {
  await rejected(book({}, "manager"), 403);

  const { id } = await create();

  await rejected(change(id, "checked_in", "manager"), 403);
  await change(id, "checked_in").expect(200);
  await rejected(change(id, "checked_out", "manager"), 403);
});

// AC-04: Reservation creation, pricing and audit integrity
test("AC-04 confirmed booking persists three nights at 42.35 for 127.05 with creation event", async () => {
  const saved = await create();

  expect(saved).toMatchObject({
    ...price,
    status: "confirmed",
    booking_reference: expect.stringMatching(/^BK-[A-F0-9]{20}$/)
  });

  const rows = await state();

  expect(rows).toHaveLength(1);

  expect(rows[0]).toMatchObject({
    ...saved,
    room_id: room.id,
    guest_id: guest.id
  });

  await history(saved.id, ["confirmed"]);
});

// Reservation resource and guest eligibility validation
test.each(["guest_id", "room_id"])(
  "unknown %s leaves no booking",
  async key => {
    await rejected(book({ [key]: missing }), 404);
  }
);

test("ineligible guest cannot book", async () => {
  await app.db.query(
    "UPDATE guests SET identity_type='nic',identity_number='INVALID' WHERE id=$1",
    [guest.id]
  );

  await rejected(book(), 400);
});

test.each(["checked_in", "checked_out"])(
  "%s rechecks guest eligibility before writing",
  async status => {
    const { id } = await create();

    if (status === "checked_out") await change(id, "checked_in").expect(200);

    await app.db.query(
      "UPDATE guests SET identity_type='nic',identity_number='INVALID' WHERE id=$1",
      [guest.id]
    );

    await rejected(change(id, status), 400);
  }
);

// Booking amount, room status and input validation
test("booking amount overflow rolls back without a reservation or event", async () => {
  await app
    .write("patch", "/rooms/" + room.id, {
      nightly_rate: "99999999.99"
    })
    .expect(200);

  await rejected(book({ departure_date: day(10001) }), 400);
});

test("inactive room cannot be booked", async () => {
  await app
    .write("patch", "/rooms/" + room.id, {
      is_active: false
    })
    .expect(200);

  await rejected(book(), 409);
});

test("missing fields, invalid IDs and client pricing or actor overrides fail", async () => {
  for (const field of Object.keys(stay)) await rejected(
    book({ [field]: undefined }),
    400
  );

  for (const input of [
    { guest_id: 0 },
    { room_id: "1" },
    { nightly_rate_snapshot: 1 },
    { actor_id: 1 }
  ]) {
    await rejected(book(input), 400);
  }
});

// AC-02: Stay date validation and overlap prevention
test("AC-02 zero-night, reversed, past and invalid stays fail", async () => {
  for (const [arrival_date, departure_date] of [
    [day(1), day(1)],
    [day(2), day(1)],
    [day(-1), day(1)],
    ["2030-02-30", "2030-03-02"]
  ]) {
    await rejected(book({ arrival_date, departure_date }), 400);
  }
});

test("AC-02 overlap conflicts and back-to-back bookings succeed", async () => {
  await create();

  await rejected(
    book({
      arrival_date: day(2),
      departure_date: day(4)
    }),
    409
  );

  await create({
    arrival_date: day(3),
    departure_date: day(5)
  });

  expect(await state()).toHaveLength(2);
});

// Historical booking price preservation
test("changing the room rate preserves the original booking amount", async () => {
  await create();

  await app
    .write("patch", "/rooms/" + room.id, {
      nightly_rate: "77.00"
    })
    .expect(200);

  expect((await state())[0]).toMatchObject(price);

  expect(
    await create({
      arrival_date: day(3),
      departure_date: day(4)
    })
  ).toMatchObject({ total_amount: "77.00" });
});

// Reservation retrieval, filtering and guest data privacy
test.each([desk, "manager"])(
  "%s reads details and searches summaries without sensitive fields",
  async role => {
    const saved = await create();

    const details = await app
      .get(path + "/" + saved.id, role)
      .expect(200);

    expect(details.body.data.reservation).toMatchObject({
      ...stay,
      ...saved
    });

    const query = {
      search: saved.booking_reference,
      status: "confirmed",
      arrival_date: stay.arrival_date,
      departure_date: stay.departure_date
    };

    const result = await app
      .get(path, role)
      .query(query)
      .expect(200);

    const rows = result.body.data.reservations;

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject(saved);

    for (const key of [
      "identity_number",
      "identity_type",
      "phone",
      "email",
      "address"
    ]) {
      expect(Object.hasOwn(rows[0], key)).toBe(false);
    }

    for (const filter of [
      { search: "NO-" + saved.booking_reference },
      { status: "cancelled" },
      { arrival_date: day(1) },
      { departure_date: day(4) }
    ]) {
      const empty = await app
        .get(path, role)
        .query({ ...query, ...filter })
        .expect(200);

      expect(empty.body.data.reservations).toEqual([]);
    }
  }
);

test("invalid and unknown IDs fail for details, events and transitions", async () => {
  for (const [id, code] of [
    ["bad", 400],
    [missing, 404]
  ]) {
    for (const suffix of ["", "/events"]) await app
      .get(path + "/" + id + suffix)
      .expect(code);

    await rejected(change(id, "cancelled"), code);
  }
});

// Check-in, check-out and reservation lifecycle
test("check-in and check-out persist in order with unchanged dates and pricing", async () => {
  const saved = await create();

  for (const status of ["checked_in", "checked_out"]) {
    const result = await change(saved.id, status).expect(200);

    expect(result.body.data.reservation.status).toBe(status);

    expect((await state())[0]).toMatchObject({
      status,
      ...price
    });

    const details = await app
      .get(path + "/" + saved.id)
      .expect(200);

    expect(details.body.data.reservation).toMatchObject({
      ...stay,
      ...saved,
      status
    });
  }

  await history(saved.id, ["confirmed", "checked_in", "checked_out"]);
});

test("early check-in fails", async () => {
  const { id } = await create({ arrival_date: day(1) });

  await rejected(change(id, "checked_in"), 409);
});

test("check-in on departure day fails", async () => {
  const { id } = await create();

  await app.db.query(
    "UPDATE reservations SET arrival_date=$1,departure_date=$2 WHERE id=$3",
    [day(-2), day(0), id]
  );

  await rejected(change(id, "checked_in"), 409);
});

test("check-out before check-in and unsupported transitions fail", async () => {
  const { id } = await create();

  await rejected(change(id, "checked_out"), 409);
  await rejected(change(id, "confirmed"), 400);
});

// AC-03: Cancellation and reservation status restrictions
test("AC-03 checked-in stays reject cancellation by either role and repeated check-in", async () => {
  const { id } = await create();

  await change(id, "checked_in").expect(200);

  for (const role of [desk, "manager"]) await rejected(
    change(id, "cancelled", role),
    409
  );

  await rejected(change(id, "checked_in"), 409);
});

test("checked-out stays reject cancellation and repeated check-out", async () => {
  const { id } = await create();

  await change(id, "checked_in").expect(200);
  await change(id, "checked_out").expect(200);

  await rejected(change(id, "cancelled"), 409);
  await rejected(change(id, "checked_out"), 409);
});

// AC-03: Cancellation releases availability and permits rebooking
test.each([desk, "manager"])(
  "AC-03 %s cancellation releases availability and permits rebooking",
  async role => {
    async function available() {
      const response = await app
        .get("/rooms/availability")
        .query({
          arrival: stay.arrival_date,
          departure: stay.departure_date
        })
        .expect(200);

      return response.body.data.rooms.some(item => item.id === room.id);
    }

    const { id } = await create();

    expect(await available()).toBe(false);

    await change(id, "cancelled", role).expect(200);

    expect(await available()).toBe(true);

    await history(id, ["confirmed", "cancelled"], role);

    await rejected(change(id, "cancelled", role), 409);
    await rejected(change(id, "checked_in"), 409);

    expect((await create()).id).not.toBe(id);
  }
);

// AC-01: Concurrent booking prevention and transaction integrity
test("AC-01 simultaneous bookings persist one reservation and one creation event", async () => {
  // Hold the room until both independent HTTP transactions reach the row lock.
  const gate = await app.db.connect();

  let requests, waiting = 0;

  try {
    await gate.query("BEGIN");

    await gate.query(
      "SELECT id FROM rooms WHERE id=$1 FOR UPDATE",
      [room.id]
    );

    requests = Promise.all([book(), book()]);

    for (let attempt = 0; attempt < 100; attempt++) {
      const result = await gate.query(`WITH RECURSIVE blocked(pid) AS (
        SELECT pg_backend_pid()
        UNION
        SELECT l.pid FROM pg_locks l JOIN blocked b ON b.pid = ANY(pg_blocking_pids(l.pid))
        WHERE l.relation='rooms'::regclass AND l.mode='RowShareLock'
      ) SELECT pid FROM blocked WHERE pid <> pg_backend_pid()`);

      waiting = result.rowCount;

      if (waiting === 2) break;

      await delay(20);
    }
  } finally {
    try {
      await gate.query("ROLLBACK");
    } finally {
      gate.release();

      if (requests) await requests;
    }
  }

  expect(waiting).toBe(2);

  const responses = await requests;

  expect(responses.map(r => r.status).sort()).toEqual([201, 409]);

  expect(responses.find(r => r.status === 409).body).toMatchObject({
    success: false,
    message: "Room no longer available. Select another room."
  });

  const winner = responses.find(r => r.status === 201).body.data.reservation;
  const rows = await state();

  expect(rows).toHaveLength(1);

  expect(rows[0]).toMatchObject({
    ...winner,
    status: "confirmed",
    actor_id: app.actors[desk],
    from_status: null,
    to_status: "confirmed"
  });
}, 15000);