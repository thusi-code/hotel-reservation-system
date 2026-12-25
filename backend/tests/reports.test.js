const { integration } = require("./integration");

// Test setup
const app = integration();
const path = "/occupancy";

// Shared occupancy request helper
async function count(date, expected) {
  await app.get(path).query({ date }).expect(200, {
    success: true,
    data: {
      date,
      booked_room_count: expected
    }
  });
}

// Authentication and role-based authorization
test("only authenticated managers can read occupancy", async () => {
  const query = { date: "2027-01-11" };

  await app.api.get("/api" + path).query(query).expect(401);
  await app.get(path, "receptionist").query(query).expect(403);
});

// AC-04: Occupancy calculation and reservation status rules
test("AC-04 counts confirmed, checked-in and checked-out rooms but excludes cancellations", async () => {
  // 101/105 confirmed, 102/106 checked in, 103/107 checked out, 104/108 cancelled.
  await count("2027-01-11", 6);
});

test("AC-04 includes arrival and excludes departure", async () => {
  await count("2027-01-10", 6);
  await count("2027-01-12", 0);
});

test("AC-04 counts all eight second-round bookings and zero on an empty date", async () => {
  await count("2027-01-20", 8);
  await count("2027-01-19", 0);
});

// Occupancy date validation
test("occupancy rejects missing and invalid dates", async () => {
  for (const query of [
    {},
    { date: "2027-02-29" },
    { date: "11/01/2027" }
  ]) {
    await app.get(path).query(query).expect(400);
  }
});