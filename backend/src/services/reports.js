// Each report runs as one statement so totals and detail share a PostgreSQL snapshot.
const base = `WITH inventory AS (
    SELECT r.id, r.room_number, t.name AS room_type_name, t.id AS room_type_id
    FROM rooms r JOIN types t ON t.id = r.room_type_id
  ), days AS (
    SELECT $1::date + i AS day FROM generate_series(0, $2::date - $1::date) i
  )`;

// Occupied room reservations
const occupied = `, stays AS (
    SELECT b.id, b.room_id, b.guest_id, b.booking_reference, b.arrival_date,
      b.departure_date, b.status, r.room_number, r.room_type_name, r.room_type_id
    FROM reservations b JOIN inventory r ON r.id = b.room_id
    WHERE b.status <> 'cancelled' AND b.arrival_date <= $2 AND b.departure_date > $1
  )`;

// Daily room occupancy calculation
const daily = `${occupied}, daily AS (
    SELECT d.day, count(DISTINCT s.room_id) AS booked, (SELECT count(*) FROM inventory) AS rooms
    FROM days d LEFT JOIN stays s ON s.arrival_date <= d.day AND s.departure_date > d.day
    GROUP BY d.day
  )`;

// Occupancy report query
const occupancy = `${daily}, totals AS (
    SELECT max(rooms) AS rooms, sum(booked) AS booked, sum(rooms) AS capacity FROM daily
  ), breakdown AS (
    SELECT t.name, count(DISTINCT (s.room_id, d.day)) FILTER (WHERE d.day IS NOT NULL) AS booked
    FROM types t LEFT JOIN stays s ON s.room_type_id = t.id
    LEFT JOIN days d ON d.day >= s.arrival_date AND d.day < s.departure_date GROUP BY t.id, t.name
  ), details AS (
    SELECT s.booking_reference, s.room_number, s.room_type_name, g.full_name,
      s.arrival_date, s.departure_date, s.status
    FROM stays s JOIN guests g ON g.id = s.guest_id WHERE $1 = $2
  )
  SELECT json_build_object('rooms', rooms, 'booked', booked, 'unbooked', capacity - booked,
      'rate', coalesce(round(booked * 100 / nullif(capacity, 0), 2), 0)) AS summary,
    (SELECT json_agg(b ORDER BY name) FROM breakdown b) AS breakdown,
    (SELECT json_agg(d ORDER BY day) FROM (
      SELECT day, rooms, booked, rooms - booked AS unbooked,
        coalesce(round(booked * 100.0 / nullif(rooms, 0), 2), 0) AS rate FROM daily
    ) d) AS trend,
    (SELECT json_agg(x ORDER BY room_number) FROM details x) AS records
  FROM totals`;

// Estimated revenue report query
const revenue = `, stays AS (
    SELECT r.room_type_id, b.status, b.nightly_rate_snapshot AS rate,
      greatest(b.arrival_date, $1::date) AS first_day,
      least(b.departure_date, $2::date + 1) AS stop_day
    FROM reservations b JOIN inventory r ON r.id = b.room_id
    WHERE b.arrival_date <= $2 AND b.departure_date > $1
  ), amounts AS (
    SELECT *, greatest(0, stop_day - first_day) AS nights FROM stays
  ), grouped AS (
    SELECT grouping(t.id) AS overall, t.name,
      coalesce(sum(nights) FILTER (WHERE status <> 'cancelled'), 0) AS nights,
      coalesce(sum(nights * rate) FILTER (WHERE status = 'confirmed'), 0) AS confirmed,
      coalesce(sum(nights * rate) FILTER (WHERE status = 'checked_in'), 0) AS checked_in,
      coalesce(sum(nights * rate) FILTER (WHERE status = 'checked_out'), 0) AS checked_out,
      coalesce(sum(nights * rate) FILTER (WHERE status = 'cancelled'), 0) AS cancelled
    FROM types t LEFT JOIN amounts a ON a.room_type_id = t.id
    GROUP BY GROUPING SETS ((t.id, t.name), ())
  ), values_by_type AS (
    SELECT *, confirmed + checked_in + checked_out AS estimated FROM grouped
  ), buckets AS (
    SELECT min(day) AS day, max(day) + 1 AS stop FROM days
    GROUP BY date_trunc(CASE WHEN $2::date - $1::date < 31 THEN 'day'
      WHEN $2::date - $1::date < 120 THEN 'week' ELSE 'month' END, day::timestamp)
  ), trend AS (
    SELECT d.day, coalesce(sum((least(d.stop,s.stop_day) - greatest(d.day,s.first_day)) * rate),0)::text AS estimated
    FROM buckets d LEFT JOIN stays s ON s.first_day < d.stop AND s.stop_day > d.day
      AND s.status <> 'cancelled' GROUP BY d.day
  ), formatted AS (
    SELECT overall, name, nights, confirmed::text, checked_in::text, checked_out::text,
      estimated::text, cancelled::text, coalesce(round(estimated / nullif(nights,0),2),0)::text AS average
    FROM values_by_type
  )
  SELECT (SELECT row_to_json(f) FROM formatted f WHERE overall = 1) AS summary,
    (SELECT json_agg(f ORDER BY name) FROM formatted f WHERE overall = 0) AS breakdown,
    (SELECT json_agg(t ORDER BY day) FROM trend t) AS trend,
    CASE WHEN $2::date - $1::date < 31 THEN 'Daily' WHEN $2::date - $1::date < 120
      THEN 'Weekly' ELSE 'Monthly' END AS interval_label`;

// Reservation report with filtering, sorting and pagination
function reservations(sort, direction, batch) {
  // sort and direction are allowlisted by the route. Preserve numeric ordering before JSON conversion.
  const cohort = `, cohort AS (
    SELECT b.id, b.booking_reference, g.full_name, r.room_number, r.room_type_name,
      b.arrival_date, b.departure_date, b.total_nights, b.nightly_rate_snapshot,
      b.total_amount, b.status, b.created_at, (b.created_at AT TIME ZONE 'Asia/Colombo')::date AS created_date
    FROM reservations b JOIN inventory r ON r.id = b.room_id JOIN guests g ON g.id = b.guest_id
    WHERE b.created_at >= ($1::date::timestamp AT TIME ZONE 'Asia/Colombo')
      AND b.created_at < (($2::date + 1)::timestamp AT TIME ZONE 'Asia/Colombo')
  ), matched AS (
    SELECT * FROM cohort WHERE ($4::text IS NULL OR status = $4)
      AND ($5::text IS NULL OR strpos(lower(booking_reference),lower($5)) > 0
        OR strpos(lower(full_name),lower($5)) > 0 OR strpos(lower(room_number),lower($5)) > 0)
  ), page_rows AS (
    SELECT * FROM matched ORDER BY ${sort} ${direction}, id DESC LIMIT $6 OFFSET $7
  )`;
  const records = `(SELECT count(*)::integer FROM matched) AS total,
    (SELECT sum(hashtextextended(c::text, 0))::text FROM cohort c) AS revision,
    (SELECT json_agg(to_jsonb(p) || jsonb_build_object('nightly_rate_snapshot',
      p.nightly_rate_snapshot::text, 'total_amount', p.total_amount::text)
      ORDER BY ${sort} ${direction}, id DESC) FROM page_rows p) AS records`;
  if (batch) return cohort + " SELECT " + records;
  return `${cohort}, counts AS (
    SELECT count(*) AS total, count(*) FILTER (WHERE status = 'confirmed') AS confirmed,
      count(*) FILTER (WHERE status = 'checked_in') AS checked_in,
      count(*) FILTER (WHERE status = 'checked_out') AS checked_out,
      count(*) FILTER (WHERE status = 'cancelled') AS cancelled FROM cohort
  ), trend AS (
    SELECT day, count(c.id) AS total, count(c.id) FILTER (WHERE status = 'cancelled') AS cancelled
    FROM days LEFT JOIN cohort c ON c.created_date = day GROUP BY day
  )
  SELECT ${records}, (SELECT json_agg(t ORDER BY day) FROM trend t) AS trend,
    (SELECT to_jsonb(c) || jsonb_build_object('rate',
      coalesce(round(cancelled * 100.0 / nullif(total,0),2),0)) FROM counts c) AS summary`;
}

// Centralized report service
async function report(db, kind, query) {
  const { start, end, room_type_id = null, status, search, sort = "created_at",
    direction = "desc", batch } = query;
  const params = [start, end, room_type_id];
  const filters = { start, end, room_type_id };
  let sql;

  // Select the report query and configure filters
  if (kind === "reservations") {
    const page = Number(query.page || 1);
    const size = batch ? 1000 : Number(query.page_size || 10);
    Object.assign(filters, { status, search: search?.trim(), sort, direction, page, page_size: size });
    params.push(status, filters.search || null, size, (page - 1) * size);
    sql = reservations(sort, direction, batch);
  } else if (kind === "trend") {
    sql = daily + " SELECT json_agg(json_build_object('day', day, 'booked', booked) ORDER BY day) AS trend FROM daily";
  } else if (kind === "count") {
    sql = occupied + " SELECT count(DISTINCT room_id)::integer AS booked FROM stays";
  } else {
    sql = kind === "occupancy" ? occupancy : revenue;
  }

  // Execute the report query and return normalized results
  const { rows: [row] } = await db.query(`WITH types AS (
      SELECT id, name FROM room_types WHERE $3::integer IS NULL OR id = $3
    ), result AS (${base}${sql})
    SELECT result.*, (SELECT name FROM types WHERE id = $3) AS room_type
    FROM result WHERE $3 IS NULL OR EXISTS (SELECT FROM types)`, params);
  if (!row) return null;
  return { ...row, filters, records: row.records ?? [], breakdown: row.breakdown ?? [] };
}

module.exports = { report };