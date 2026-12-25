const roomFields = `
  r.id, r.room_number, r.room_type_id, t.name AS room_type_name,
  r.capacity, r.nightly_rate, r.is_active
`;

// Room and room type management service
function roomService(db) {
  // Retrieve all room types
  async function listTypes() {
    const { rows } = await db.query(
      "SELECT id, name, description FROM room_types ORDER BY name"
    );

    return rows;
  }

  // Create or update a room type
  async function saveType({ name, description }, id) {
    const result = id
      ? await db.query(
          `UPDATE room_types
           SET name = COALESCE($1, name),
               description = CASE WHEN $2 THEN $3 ELSE description END
           WHERE id = $4
           RETURNING id, name, description`,
          [name, description !== undefined, description, id]
        )
      : await db.query(
          `INSERT INTO room_types (name, description)
           VALUES ($1, $2)
           RETURNING id, name, description`,
          [name, description]
        );

    return result.rows[0];
  }

  // Retrieve rooms with search and filtering
  async function listRooms({ search, room_type_id, is_active }) {
    const { rows } = await db.query(
      `SELECT ${roomFields}
       FROM rooms r
       JOIN room_types t ON t.id = r.room_type_id
       WHERE ($1::text IS NULL OR strpos(lower(r.room_number), lower($1)) > 0)
         AND ($2::integer IS NULL OR r.room_type_id = $2)
         AND ($3::boolean IS NULL OR r.is_active = $3)
       ORDER BY r.room_number`,
      [search?.trim(), room_type_id, is_active]
    );

    return rows;
  }

  // Check room availability and exclude overlapping reservations
  async function availableRooms({ arrival, departure, room_type_id }, roomId, countOnly = false) {
    const { rows } = await db.query(
      `SELECT ${countOnly ? "count(*)::integer AS available" : roomFields}
       FROM rooms r
       JOIN room_types t ON t.id = r.room_type_id
       WHERE r.is_active
         AND ($3::integer IS NULL OR r.room_type_id = $3)
         AND ($4::integer IS NULL OR r.id = $4)
         AND NOT EXISTS (
           SELECT 1 FROM reservations b
           WHERE b.room_id = r.id
             AND b.status <> 'cancelled'
             AND b.arrival_date < $2::date
             AND b.departure_date > $1::date
         )
       ${countOnly ? "" : "ORDER BY r.room_number"}`,
      [arrival, departure, room_type_id, roomId]
    );

    return countOnly ? rows[0].available : rows;
  }

  // Create or update room details
  async function saveRoom(room, id) {
    const values = [
      room.room_number,
      room.room_type_id,
      room.capacity,
      room.nightly_rate,
      room.is_active
    ];

    // UPDATE takes a row lock conflicting with booking confirmation's FOR UPDATE.
    const statement = id
      ? `UPDATE rooms
         SET room_number = COALESCE($1, room_number),
             room_type_id = COALESCE($2, room_type_id),
             capacity = COALESCE($3, capacity),
             nightly_rate = COALESCE($4, nightly_rate),
             is_active = COALESCE($5, is_active)
         WHERE id = $6`
      : `INSERT INTO rooms (room_number, room_type_id, capacity, nightly_rate, is_active)
         VALUES ($1, $2, $3, $4, COALESCE($5, true))`;

    const { rows } = await db.query(
      `WITH saved AS (${statement} RETURNING *)
       SELECT ${roomFields}
       FROM saved r
       JOIN room_types t ON t.id = r.room_type_id`,
      id ? [...values, id] : values
    );

    return rows[0];
  }

  return { listTypes, saveType, listRooms, availableRooms, saveRoom };
}

module.exports = { roomService };