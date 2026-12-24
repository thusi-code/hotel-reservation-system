const fields = "id, full_name, phone, email, created_at";

function guestService(db) {
  async function list(search) {
    const { rows } = await db.query(
      `SELECT ${fields}
       FROM guests
       WHERE $1::text = ''
          OR strpos(lower(full_name), lower($1)) > 0
          OR strpos(phone, $1) > 0
          OR strpos(lower(email), lower($1)) > 0
       ORDER BY created_at DESC, id DESC`,
      [search]
    );

    return rows;
  }

  async function find(id) {
    const { rows } = await db.query(
      `SELECT ${fields} FROM guests WHERE id = $1`,
      [id]
    );

    return rows[0];
  }

  async function save({ full_name, phone, email }, id) {
    const result = id
      ? await db.query(
          `UPDATE guests
           SET full_name = COALESCE($1, full_name),
               phone = COALESCE($2, phone),
               email = CASE WHEN $3 THEN $4 ELSE email END
           WHERE id = $5
           RETURNING ${fields}`,
          [full_name, phone, email !== undefined, email, id]
        )
      : await db.query(
          `INSERT INTO guests (full_name, phone, email)
           VALUES ($1, $2, $3)
           RETURNING ${fields}`,
          [full_name, phone, email ?? null]
        );

    return result.rows[0];
  }

  async function history(id) {
    const { rows } = await db.query(
      `SELECT b.booking_reference, r.room_number, t.name AS room_type_name,
              to_char(b.arrival_date, 'YYYY-MM-DD') AS arrival_date,
              to_char(b.departure_date, 'YYYY-MM-DD') AS departure_date,
              b.total_nights, b.nightly_rate_snapshot, b.total_amount, b.status
       FROM reservations b
       JOIN rooms r ON r.id = b.room_id
       JOIN room_types t ON t.id = r.room_type_id
       WHERE b.guest_id = $1
       ORDER BY b.arrival_date DESC, b.id DESC`,
      [id]
    );

    return rows;
  }

  return { list, find, save, history };
}

module.exports = { guestService };
