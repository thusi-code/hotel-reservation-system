const { Pool } = require("pg");

for (const key of ["DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD", "DB_PORT"]) {
  if (!process.env[key]) throw Error("Missing " + key);
}
if (!/^\d+$/.test(process.env.DB_PORT) || +process.env.DB_PORT < 1 || +process.env.DB_PORT > 65535) {
  throw Error("Invalid DB_PORT");
}

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  connectionTimeoutMillis: 5000,
  options: "-c search_path=public"
});

pool.on("error", () => console.error("Idle database connection error"));
module.exports = pool;
