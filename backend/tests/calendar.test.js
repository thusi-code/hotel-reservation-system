const { integration } = require("./integration");

// Test setup
const app = integration();
const path = "/reservations/calendar";
const range = {
  arrival_date: "2027-01-10",
  departure_date: "2027-01-12"
};

// Shared calendar request helper
async function calendar(query, role) {
  const response = await app
    .get(path, role)
    .query({ ...range, ...query })
    .expect(200);

  return response.body.data.reservations;
}

// Authentication and role-based access
test("calendar requires login and both roles see matching stays", async () => {
  await app.api.get("/api" + path).query(range).expect(401);

  const rows = await calendar({});

  expect(rows).toHaveLength(8);
  expect(await calendar({}, "receptionist")).toEqual(rows);
});

// Calendar response and guest data privacy
test("calendar exposes booking, room and guest without identity details", async () => {
  const rows = await calendar({ search: "DEMO-2027-101" });

  expect(rows).toEqual([
    {
      ...range,
      id: expect.any(Number),
      booking_reference: "DEMO-2027-101",
      room_number: "101",
      full_name: expect.stringMatching(/\S/),
      status: "confirmed"
    }
  ]);
});

// Reservation date boundaries
test("calendar includes partial overlaps and excludes touching stays", async () => {
  expect(
    await calendar({
      arrival_date: "2027-01-11",
      departure_date: "2027-01-13"
    })
  ).toHaveLength(8);

  expect(
    await calendar({
      arrival_date: "2027-01-12",
      departure_date: "2027-01-20"
    })
  ).toEqual([]);
});

// Reservation status filtering
test("calendar filters status within the requested dates", async () => {
  const rows = await calendar({ status: "cancelled" });

  expect(rows.map(row => row.room_number).sort()).toEqual(["104", "108"]);
  expect(rows.every(row => row.status === "cancelled")).toBe(true);
});

// Calendar date range validation
test("calendar rejects missing, invalid, empty and reversed windows", async () => {
  for (const query of [
    {},
    { arrival_date: range.arrival_date },
    { ...range, arrival_date: "2027-02-29" },
    { ...range, departure_date: "2027-01-10" },
    { ...range, departure_date: "2027-01-09" }
  ]) {
    await app.get(path).query(query).expect(400);
  }
});