const summaryFields = `
  id, full_name, phone, email, identity_type, nationality, created_at,
  CASE WHEN char_length(identity_number) > 4
       THEN '****' || right(identity_number, 4)
       ELSE '****'
  END AS identity_number
`;

const detailFields = `
  id, full_name, phone, email, identity_type, identity_number,
  nationality, address, created_at, updated_at
`;

const documentKey = "upper(regexp_replace(identity_number, '[[:space:]-]', '', 'g'))";

function guestService(db) {
  async function list(search) {
    const { rows } = await db.query(
      `SELECT ${summaryFields}
       FROM guests
       WHERE $1::text = ''
          OR strpos(lower(full_name), lower($1)) > 0
          OR strpos(phone, $1) > 0
          OR strpos(lower(email), lower($1)) > 0
          OR strpos(lower(nationality), lower($1)) > 0
          OR strpos(${documentKey}, nullif(upper($2), '')) > 0
       ORDER BY created_at DESC, id DESC`,
      [search, search.replace(/[\s-]/g, "")]
    );

    return rows;
  }

  async function find(id, { summary = false, editing = false } = {}) {
    const version = editing ? ", xmin::text AS version" : "";
    const { rows } = await db.query(
      `SELECT ${summary ? summaryFields : detailFields}${version}
       FROM guests
       WHERE id = $1`,
      [id]
    );

    return rows[0];
  }

  async function saveLocked(client, guest, id, confirmed) {
    const number = guest.identity_number.replace(/[\s-]/g, "");
    // Take the lock before the lookup so a waiting writer sees the prior commit.
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext($1), hashtext(upper($2)))",
      [guest.identity_type, number]
    );
    const { rows } = await client.query(
      `SELECT EXISTS (
         SELECT 1
         FROM guests
         WHERE identity_type = $1
           AND ${documentKey} = upper($2)
           AND id IS DISTINCT FROM $3::integer
       ) AS matched`,
      [guest.identity_type, number, id ?? null]
    );

    if (rows[0].matched && !confirmed) return { duplicate: true };

    const values = [
      guest.full_name,
      guest.phone,
      guest.email,
      guest.identity_type,
      guest.identity_number,
      guest.nationality,
      guest.address
    ];

    // Guard the validated PATCH snapshot against a concurrent staff edit.
    const result = id
      ? await client.query(
          `UPDATE guests
           SET full_name = $1,
               phone = $2,
               email = $3,
               identity_type = $4,
               identity_number = $5,
               nationality = $6,
               address = $7,
               updated_at = clock_timestamp()
           WHERE id = $8 AND xmin::text = $9
           RETURNING ${summaryFields}, updated_at`,
          [...values, id, guest.version]
        )
      : await client.query(
          `INSERT INTO guests (
             full_name, phone, email, identity_type, identity_number, nationality, address
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING ${summaryFields}, updated_at`,
          values
        );

    return { guest: result.rows[0] };
  }

  async function save(guest, id, confirmed) {
    // A caller with an open transaction owns its commit and connection.
    if (db.getTransactionStatus?.() === "T") return saveLocked(db, guest, id, confirmed);

    const client = await db.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      const result = await saveLocked(client, guest, id, confirmed);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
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
