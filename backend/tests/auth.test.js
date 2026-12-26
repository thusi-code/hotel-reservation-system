require("dotenv").config({ quiet: true });
const { randomUUID, randomBytes } = require("node:crypto");
const request = require("supertest");
const jwt = require("jsonwebtoken");

// Authentication test environment configuration
const origin = "https://staff.example.test";
const password = " " + randomUUID() + " "; 
Object.assign(process.env, {
  DB_NAME: "hotel_reservation_test", NODE_ENV: "test",
  FRONTEND_ORIGIN: origin, JWT_SECRET: randomBytes(32).toString("hex")
});
const pool = require("../src/config/db");
const { migrate } = require("../scripts/database");
const { hashPassword } = require("../src/services/password");
const createApp = require("../src/app");

let db, api, manager, receptionist;

// Database initialization and staff test fixtures
beforeAll(async () => {
  db = await pool.connect();
  const check = await db.query("SELECT current_database() AS name");
  expect(check.rows[0].name).toBe("hotel_reservation_test");
  await migrate(db);
  await db.query("BEGIN");
  const hash = await hashPassword(password);
  async function fixture(role) {
    const result = await db.query(
      `INSERT INTO users(full_name, username, role, password_hash) VALUES ($1,$2,$3,$4)
       RETURNING id, full_name, username, role`,
      ["Test " + role, randomUUID(), role, hash]
    );
    return result.rows[0];
  }
  manager = await fixture("manager");
  receptionist = await fixture("receptionist");
  api = request(createApp(db));
}, 30000);

// Transaction rollback and database resource cleanup
afterAll(async () => {
  try {
    if (db?.getTransactionStatus() === "T" || db?.getTransactionStatus() === "E") {
      await db.query("ROLLBACK");
    }
  } finally {
    db?.release();
    await pool.end();
  }
});

// Authentication request helpers and expected responses
const post = path => api.post("/api/auth/" + path).set("Origin", origin);
const login = body => post("login").send(body);
const signIn = user => login({ username: " " + user.username + " ", password }).expect(200);
const cookie = response => response.headers["set-cookie"][0].split(";")[0];
const me = value => api.get("/api/auth/me").set("Cookie", value);
const logout = value => post("logout").set("Cookie", value);
const invalid = { success: false, message: "Invalid username or password" };
const required = { success: false, message: "Authentication required" };
const success = user => ({ success: true, message: "Login successful", data: { user } });

test("new hashes use cost 12 and login enforces the UTF-8 byte boundary", async () => {
  const bcrypt = require("bcrypt");
  const boundary = "é".repeat(36);
  const hash = await hashPassword(boundary);
  expect(bcrypt.getRounds(hash)).toBe(12);
  const legacy = await bcrypt.hash(boundary, 10);
  const { verifyPassword } = require("../src/services/password");
  expect(await verifyPassword(boundary, legacy)).toBe(true);
  await login({ username: manager.username, password: boundary }).expect(401, invalid);
  const response = await login({ username: manager.username, password: boundary + "a" }).expect(400);
  expect(response.body.errors.password).toBe("Password exceeds 72 bytes");
});

test("login rejects untrusted origins and limits repeated failures", async () => {
  const isolated = request(createApp(db));
  const attempt = () => isolated.post("/api/auth/login");
  await attempt().send({}).expect(403);
  await attempt().set("Origin", "https://other.invalid").send({}).expect(403);
  for (let i = 0; i < 10; i++) {
    await attempt().set("Origin", origin).send({}).expect(400);
  }
  await attempt().set("Origin", origin).send({}).expect(429);
});

test("unknown API paths return JSON and security headers with restricted CORS", async () => {
  const path = "/api/unknown";
  await api.get(path).set("Origin", origin)
    .expect("Access-Control-Allow-Origin", origin)
    .expect("Access-Control-Allow-Credentials", "true")
    .expect("X-Content-Type-Options", "nosniff")
    .expect(404, { success: false, message: "API route not found." });
  const denied = await api.get(path).set("Origin", "https://other.invalid").expect(404);
  expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
});

// Staff login and credential validation tests
test("AUTH-T01 Manager login", async () => {
  expect((await signIn(manager)).body).toEqual(success(manager));
});

test("AUTH-T02 Receptionist login", async () => {
  expect((await signIn(receptionist)).body).toEqual(success(receptionist));
});

test("AUTH-T03 Incorrect password", async () => {
  await login({ username: manager.username, password: password.trim() }).expect(401, invalid);
});

test("AUTH-T04 Unknown username", async () => {
  await login({ username: randomUUID(), password }).expect(401, invalid);
});

// Required login field validation tests
test("AUTH-T05 Missing username", async () => {
  await login({ password }).expect(400, {
    success: false, message: "Validation failed", errors: { username: "Username is required" }
  });
});

test("AUTH-T06 Missing password", async () => {
  await login({ username: manager.username }).expect(400, {
    success: false, message: "Validation failed", errors: { password: "Password is required" }
  });
});

// Session authentication and JWT validation tests
test("AUTH-T07 Current user", async () => {
  await me(cookie(await signIn(manager))).expect(200, { success: true, data: { user: manager } });
});

test("AUTH-T08 Missing token", async () => {
  await api.get("/api/auth/me").expect(401, required);
});

test("AUTH-T09 Invalid JWT", async () => {
  await me("access_token=invalid").expect(401, required);
});

test("AUTH-T10 Expired JWT", async () => {
  const token = jwt.sign({
    sub: String(manager.id), role: manager.role, jti: randomUUID(),
    iat: Math.floor(Date.now() / 1000) - 3601
  }, process.env.JWT_SECRET, { algorithm: "HS256", expiresIn: 3600 });
  await me("access_token=" + token).expect(401, required);
});

// Role-based access control test
test("AUTH-T11 Receptionist denied manager access", async () => {
  await api.get("/api/occupancy").query({ date: "2027-01-11" })
    .set("Cookie", cookie(await signIn(receptionist)))
    .expect(403, { success: false, message: "Forbidden" });
});

// Logout and token revocation tests
test("AUTH-T12 Logout clears cookie", async () => {
  const result = await logout(cookie(await signIn(manager)))
    .expect(200, { success: true, message: "Logout successful" });
  const cleared = result.headers["set-cookie"][0];
  expect(cleared.startsWith("access_token=;")).toBe(true);
  expect(cleared.includes("Path=/api") && cleared.includes("Expires=Thu, 01 Jan 1970")).toBe(true);
});

test("AUTH-T13 Revoked token rejected", async () => {
  const value = cookie(await signIn(manager));
  await logout(value).expect(200);
  await me(value).expect(401, required);
});

// Cookie security configuration tests
test("AUTH-T14 Cookie security", async () => {
  for (const mode of ["test", "production"]) {
    let isolated;
    try {
      process.env.NODE_ENV = mode;
      isolated = request(createApp(db));
    } finally {
      process.env.NODE_ENV = "test";
    }
    const response = await isolated.post("/api/auth/login").set("Origin", origin)
      .send({ username: manager.username, password }).expect(200);
    const [pair, ...attributes] = response.headers["set-cookie"][0].split("; ");
    expect(pair.startsWith("access_token=")).toBe(true);
    expect(attributes).toEqual(expect.arrayContaining(["HttpOnly", "SameSite=Strict", "Path=/api", "Max-Age=3600"]));
    expect(attributes.includes("Secure")).toBe(mode === "production");
  }
});

// Authentication response data security test
test("AUTH-T15 Only safe fields in response bodies", async () => {
  const result = await signIn(manager);
  const value = cookie(result);
  const current = await me(value).expect(200);
  const ended = await logout(value).expect(200);
  expect(result.body).toEqual(success(manager));
  expect(current.body).toEqual({ success: true, data: { user: manager } });
  expect(ended.body).toEqual({ success: true, message: "Logout successful" });
});
