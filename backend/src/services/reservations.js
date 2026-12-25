const { randomBytes } = require("node:crypto");
const { roomService } = require("./rooms");
const { bookingEligible, hotelToday, stayError } = require("../validation");

// Shared reservation query definitions
const calendarFields = `b.id, b.booking_reference, b.status, g.full_name, r.room_number,
  to_char(b.arrival_date, 'YYYY-MM-DD') AS arrival_date,
  to_char(b.departure_date, 'YYYY-MM-DD') AS departure_date`;
const fields = `${calendarFields}, b.guest_id, b.room_id, b.created_at,
  b.total_nights, b.nightly_rate_snapshot, b.total_amount,
  r.room_type_id, t.name AS room_type_name`;
const joins = `FROM reservations b JOIN guests g ON g.id = b.guest_id
  JOIN rooms r ON r.id = b.room_id JOIN room_types t ON t.id = r.room_type_id`;
const statusCounts = `count(*) AS total,
  count(*) FILTER (WHERE status = 'confirmed') AS confirmed,
  count(*) FILTER (WHERE status = 'checked_in') AS checked_in,
  count(*) FILTER (WHERE status = 'checked_out') AS checked_out,
  count(*) FILTER (WHERE status = 'cancelled') AS cancelled`;

// Allowed sorting fields and reservation status transitions
const sorts = {
  created_at: "b.created_at", booking_reference: "b.booking_reference", full_name: "g.full_name",
  room_number: "r.room_number", room_type_name: "t.name", arrival_date: "b.arrival_date",
  departure_date: "b.departure_date", total_nights: "b.total_nights",
  total_amount: "b.total_amount", status: "b.status"
};
const transitions = { checked_in: "confirmed", checked_out: "checked_in", cancelled: "confirmed" };

// Custom reservation error
class ReservationError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Guest booking eligibility validation
async function checkGuest(client, id) {
  const { rows } = await client.query(
    "SELECT full_name, phone, identity_type, identity_number FROM guests WHERE id = $1 FOR SHARE", [id]
  );
  if (!rows.length) throw new ReservationError(404, "Guest not found.");
  if (!bookingEligible(rows[0])) {
    throw new ReservationError(400, "Update the guest profile with valid contact and identity information first.");
  }
}

// Exclude sensitive guest fields from reservation summaries
function publicReservation({ phone, identity_type, identity_number, ...row }) {
  return { ...row, bookingEligible: bookingEligible({ full_name: row.full_name, phone, identity_type, identity_number }) };
}

// Reservation management service
function reservationService(db) {
  const matching = `WHERE ($1::text IS NULL OR strpos(lower(b.booking_reference), lower($1)) > 0
        OR strpos(lower(g.full_name), lower($1)) > 0 OR strpos(lower(r.room_number), lower($1)) > 0)
      AND ($2::text IS NULL OR b.status = $2)
      AND ($3::integer IS NULL OR r.room_type_id = $3)`;

  // Retrieve reservations for the calendar
  async function calendar({ search, status, room_type_id, arrival_date, departure_date }) {
    const { rows } = await db.query(`SELECT ${calendarFields} ${joins} ${matching}
      AND b.arrival_date < $5::date AND b.departure_date > $4::date
      ORDER BY b.arrival_date, b.id`,
    [search?.trim() || null, status, room_type_id, arrival_date, departure_date]);
    return rows;
  }

  // Reservation listing with filtering, sorting and pagination
  async function list({ search, status, room_type_id, arrival_date, departure_date,
    sort = "created_at", direction = "desc", page = 1, page_size = 10 }) {
    const where = `${matching}
      AND ($4::date IS NULL OR b.arrival_date = $4)
      AND ($5::date IS NULL OR b.departure_date = $5)`;
    const params = [search?.trim() || null, status, room_type_id, arrival_date, departure_date];
    const [records, count, totals] = await Promise.all([
      db.query(`SELECT ${fields}, g.phone, g.identity_type, g.identity_number
        ${joins} ${where}
        ORDER BY ${sorts[sort]} ${direction === "asc" ? "ASC" : "DESC"}, b.id DESC
        LIMIT $6 OFFSET $7`, [...params, page_size, (page - 1) * page_size]),
      db.query(`SELECT count(*) AS total ${joins} ${where}`, params),
      db.query(`SELECT ${statusCounts} FROM reservations`)
    ]);
    const summary = Object.fromEntries(Object.entries(totals.rows[0]).map(([k, v]) => [k, Number(v)]));
    const reservations = records.rows.map(publicReservation);
    return { reservations, total: Number(count.rows[0].total), summary };
  }

  // Retrieve complete reservation details
  async function details(id) {
    const { rows } = await db.query(`SELECT ${fields}, r.capacity, g.phone, g.email,
      g.identity_type, g.identity_number, g.nationality, g.address ${joins} WHERE b.id = $1`, [id]);
    if (rows[0]) return { ...rows[0], bookingEligible: bookingEligible(rows[0]) };
  }

  // Retrieve reservation audit history
  async function events(id) {
    const { rows } = await db.query(`SELECT e.id, e.actor_id, e.from_status, e.to_status,
      e.occurred_at, u.full_name AS actor_name FROM reservations b
      LEFT JOIN reservation_events e ON e.reservation_id = b.id
      LEFT JOIN users u ON u.id = e.actor_id WHERE b.id = $1 ORDER BY e.id`, [id]);
    return rows.length ? rows.filter(row => row.id != null) : null;
  }

  // Transaction management and reservation audit logging
  async function record(actor, operation) {
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const { reservation, previous } = await operation(client);
      await client.query(`INSERT INTO reservation_events (reservation_id, actor_id, from_status, to_status)
        VALUES ($1, $2, $3, $4)`, [reservation.id, actor.id, previous, reservation.status]);
      await client.query("COMMIT");
      return reservation;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  // Create a reservation with guest and room availability validation
  function create(actor, { guest_id, room_id, arrival_date, departure_date }) {
    return record(actor, async client => {
      await checkGuest(client, guest_id);
      const locked = await client.query("SELECT id FROM rooms WHERE id = $1 FOR UPDATE", [room_id]);
      if (!locked.rowCount) throw new ReservationError(404, "Room not found.");
      const [room] = await roomService(client).availableRooms({
        arrival: arrival_date, departure: departure_date
      }, room_id);
      if (!room) throw new ReservationError(409, "Room no longer available. Select another room.");
      // Lock waits can cross hotel midnight.
      const error = stayError(arrival_date, departure_date);
      if (error) throw new ReservationError(400, error);
      const reference = "BK-" + randomBytes(10).toString("hex").toUpperCase();
      const { rows } = await client.query(`INSERT INTO reservations
        (booking_reference, guest_id, room_id, arrival_date, departure_date, nightly_rate_snapshot, status)
        VALUES ($1, $2, $3, $4, $5, $6, 'confirmed')
        RETURNING id, booking_reference, status, nightly_rate_snapshot, total_nights, total_amount`,
      [reference, guest_id, room_id, arrival_date, departure_date, room.nightly_rate]);
      return { reservation: rows[0], previous: null };
    });
  }

  // Handle check-in, check-out and cancellation status transitions
  function transition(actor, id, status) {
    return record(actor, async client => {
      const { rows: [current] } = await client.query(
        `SELECT guest_id, status, to_char(arrival_date, 'YYYY-MM-DD') AS arrival,
                to_char(departure_date, 'YYYY-MM-DD') AS departure
         FROM reservations WHERE id = $1 FOR UPDATE`, [id]);
      if (!current) throw new ReservationError(404, "Reservation not found.");
      if (transitions[status] !== current.status) {
        throw new ReservationError(409, "This action is unavailable for the current reservation status.");
      }
      if (status !== "cancelled") await checkGuest(client, current.guest_id);
      if (status === "checked_in") {
        const today = hotelToday();
        if (today < current.arrival) {
          throw new ReservationError(409, "Check-in is not available before the reservation arrival date.");
        }
        if (today >= current.departure) {
          throw new ReservationError(409, "The reservation stay period has ended. Check-in is no longer available.");
        }
      }
      const { rows } = await client.query(
        "UPDATE reservations SET status = $2 WHERE id = $1 RETURNING id, booking_reference, status",
        [id, status]);
      return { reservation: rows[0], previous: current.status };
    });
  }

  return { list, calendar, details, events, create, transition };
}

module.exports = { reservationService, ReservationError, sorts, transitions, calendarFields, joins, statusCounts, publicReservation };