const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { integration } = require("./integration");
const { guestService } = require("../src/services/guests");

// Independent transactions must see committed versions and duplicate identities.
const app = integration({ committed: true });
const write = (body, id) => app.write(id ? "patch" : "post",
  id ? "/guests/" + id : "/guests", body, "receptionist");
let guest;

beforeEach(() => {
  guest = {
    full_name: "Security fixture " + randomUUID(),
    phone: "5550101",
    identity_type: "passport",
    identity_number: randomUUID().toUpperCase()
  };
});

afterEach(async () => {
  await app.db.query("DELETE FROM guests WHERE full_name = $1", [guest.full_name]);
});

test("a competing normalized identity waits, warns and requires explicit confirmation", async () => {
  const first = await app.db.connect();
  let pending;
  try {
    await first.query("BEGIN");
    await guestService(first).save(guest);
    const other = { ...guest, identity_number: guest.identity_number.replaceAll("-", "").toLowerCase() };
    pending = write(other).then(response => response);
    // pg_stat_activity can retain a snapshot taken before the HTTP connection
    // opened. Observe the live waiter on this transaction's two-key lock.
    let blocked = false;
    for (let i = 0; i < 100 && !blocked; i++) {
      const result = await first.query(`
        SELECT waiter.pid
        FROM pg_locks holder
        JOIN pg_locks waiter USING (locktype, database, classid, objid, objsubid)
        WHERE holder.pid = pg_backend_pid() AND holder.granted
          AND holder.locktype = 'advisory' AND holder.objsubid = 2
          AND waiter.pid <> holder.pid AND NOT waiter.granted
          AND holder.pid = ANY(pg_blocking_pids(waiter.pid))`);
      blocked = result.rowCount > 0;
      if (!blocked) await delay(20);
    }
    expect(blocked).toBe(true);
    await first.query("COMMIT");
    const warning = await pending;
    expect(warning.status).toBe(409);
    expect(warning.body.code).toBe("POSSIBLE_DUPLICATE_IDENTITY");
    const count = async () => (await app.db.query(
      "SELECT id FROM guests WHERE full_name = $1", [guest.full_name]
    )).rowCount;
    expect(await count()).toBe(1);
    await write(other).set("X-Confirm-Duplicate-Identity", "true").expect(201);
    expect(await count()).toBe(2);
  } finally {
    try {
      if (first.getTransactionStatus() !== "I") await first.query("ROLLBACK");
    } finally {
      first.release(first.getTransactionStatus() !== "I");
      await pending;
    }
  }
});

test("stale forms cannot overwrite a newer edit, including on duplicate confirmation", async () => {
  const { id } = (await write(guest).expect(201)).body.data.guest;
  const detail = async () => (await app.get("/guests/" + id, "receptionist").expect(200)).body.data.guest;
  const { version } = await detail();
  expect(version).toMatch(/^\d+$/);
  await write({ phone: "5550102" }, id).set("X-Guest-Version", version).expect(200);
  await write({ phone: "5550103" }, id).set("X-Guest-Version", version)
    .set("X-Confirm-Duplicate-Identity", "true").expect(409);
  expect((await detail()).phone).toBe("5550102");
});

test("address limits preserve unchanged legacy text and reject oversized writes", async () => {
  const address = "😀".repeat(500);
  const longer = address + "x";
  await write({ ...guest, address: longer }).expect(400);
  const { id } = (await write({ ...guest, address }).expect(201)).body.data.guest;
  await write({ address: longer }, id).expect(400);
  const stored = async () => (await app.db.query(
    "SELECT address FROM guests WHERE id = $1", [id]
  )).rows[0].address;
  expect(await stored()).toBe(address);
  await app.db.query("UPDATE guests SET address = $1 WHERE id = $2", [longer, id]);
  await write({ phone: "5550104" }, id).expect(200);
  expect(await stored()).toBe(longer);
});
