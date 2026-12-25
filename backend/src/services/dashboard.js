const { hotelToday } = require("../validation");
const { roomService } = require("./rooms");
const { report } = require("./reports");
const { calendarFields, joins, statusCounts, publicReservation } = require("./reservations");

// Dashboard summary and recent activity query
const summary = `WITH inventory AS (
    SELECT (SELECT count(*) FROM room_types) AS types, count(*) AS total, count(*) FILTER (WHERE is_active) AS active,
      count(*) FILTER (WHERE NOT is_active) AS inactive FROM rooms
  ), counts AS (
    SELECT ${statusCounts},
      count(*) FILTER (WHERE status = 'confirmed' AND arrival_date > $1) AS upcoming,
      count(DISTINCT guest_id) FILTER (WHERE status = 'checked_in') AS guests,
      count(*) FILTER (WHERE arrival_date = $1 AND status <> 'cancelled') AS arrivals,
      count(*) FILTER (WHERE departure_date = $1 AND status <> 'cancelled') AS departures
    FROM reservations
  ), upcoming AS (
    SELECT b.id, b.booking_reference, b.status, g.full_name, r.room_number, b.arrival_date
    ${joins} WHERE b.status = 'confirmed' AND b.arrival_date > $1
    ORDER BY b.arrival_date, b.id LIMIT 5
  ), activity AS (
    SELECT e.id, b.booking_reference, r.room_number, e.to_status, e.occurred_at, u.full_name AS actor_name
    FROM reservation_events e JOIN reservations b ON b.id = e.reservation_id
    JOIN rooms r ON r.id = b.room_id JOIN users u ON u.id = e.actor_id
    ORDER BY e.occurred_at DESC, e.id DESC LIMIT 5
  )
  SELECT row_to_json(inventory) AS rooms, row_to_json(counts) AS reservations,
    (SELECT json_agg(x ORDER BY arrival_date, id) FROM upcoming x) AS upcoming,
    (SELECT json_agg(x ORDER BY occurred_at DESC, id DESC) FROM activity x) AS activity
  FROM inventory CROSS JOIN counts`;

// Weekly arrivals and departures query
const weeklySchedule = `WITH days AS (
    SELECT $1::date - i AS day FROM generate_series(0, 6) i
  )
  SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
    count(*) FILTER (WHERE b.arrival_date = d.day)::integer AS arrivals,
    count(*) FILTER (WHERE b.departure_date = d.day)::integer AS departures
  FROM days d LEFT JOIN reservations b ON b.status <> 'cancelled'
    AND (b.arrival_date = d.day OR b.departure_date = d.day)
  GROUP BY d.day ORDER BY d.day`;

// Role-based dashboard service
async function dashboard(db, role) {
  const today = hotelToday();
  const manager = role === "manager";
  const boundary = new Date(today);
  boundary.setUTCDate(boundary.getUTCDate() + (manager ? -6 : 1));
  const date = boundary.toISOString().slice(0, 10);
  const eligibility = manager ? "" : ", g.phone, g.identity_type, g.identity_number";

  // Fetch dashboard data concurrently
  const [result, scheduled, analytics, available] = await Promise.all([
    db.query(summary, [today]),
    db.query(`SELECT ${calendarFields}${eligibility} ${joins}
      WHERE b.status <> 'cancelled' AND (b.arrival_date = $1 OR b.departure_date = $1)
      ORDER BY r.room_number, b.id`, [today]),
    manager ? report(db, "trend", { start: date, end: today }) : db.query(weeklySchedule, [today]),
    manager ? null : roomService(db).availableRooms({ arrival: today, departure: date }, null, true)
  ]);
  const { rooms, reservations, upcoming, activity } = result.rows[0];

  // Construct the role-specific dashboard response
  return {
    today, rooms, reservations, upcoming: upcoming ?? [], activity: activity ?? [],
    scheduled: manager ? scheduled.rows : scheduled.rows.map(publicReservation),
    ...(manager ? { trend: analytics.trend } : { schedule: analytics.rows, available })
  };
}

module.exports = { dashboard };