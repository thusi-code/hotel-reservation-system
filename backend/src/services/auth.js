const jwt = require("jsonwebtoken");
const { randomUUID } = require("node:crypto");
const { verifyPassword } = require("./password");

const lifetime = 3600;
const staffRole = role => ["manager", "receptionist"].includes(role);
const fields = "id, full_name, username, role";

function authService(db, secret) {
  const revoked = new Set();

  async function login(username, password) {
    const { rows } = await db.query(
      `SELECT ${fields}, password_hash FROM users WHERE username = $1`, [username]
    );
    const { password_hash, ...user } = rows[0] || {};
    const valid = await verifyPassword(password, password_hash);
    if (!valid || !password_hash || !staffRole(user.role)) return null;
    const token = jwt.sign({ role: user.role }, secret, {
      algorithm: "HS256", subject: String(user.id), jwtid: randomUUID(), expiresIn: lifetime
    });
    return { user, token };
  }

  async function session(token) {
    if (!token) return null;
    let claims;
    try {
      claims = jwt.verify(token, secret, { algorithms: ["HS256"] });
    } catch {
      return null;
    }
    const { sub, role, jti, iat, exp } = claims;
    if (typeof sub !== "string" || !/^[1-9]\d{0,9}$/.test(sub) || Number(sub) > 2147483647 ||
        !staffRole(role) || typeof jti !== "string" || !jti.trim() || revoked.has(jti) ||
        !Number.isInteger(iat) || iat > Date.now() / 1000 || exp !== iat + lifetime) return null;

    const { rows } = await db.query(`SELECT ${fields} FROM users WHERE id = $1`, [sub]);
    if (!staffRole(rows[0]?.role)) return null;
    return { user: rows[0], jti, exp };
  }

  function revoke({ jti, exp }) {
    revoked.add(jti);
    setTimeout(() => revoked.delete(jti), Math.max(1, exp * 1000 - Date.now())).unref();
  }

  return { login, session, revoke };
}

module.exports = { authService, lifetime, staffRole };
