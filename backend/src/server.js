require("dotenv").config({ quiet: true });

const createApp = require("./app");
const pool = require("./config/db");
const app = createApp(pool);

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await pool.query("SELECT 1");

    console.log("PostgreSQL connected successfully");

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });

  } catch {
    console.error("Server startup failed");
    await pool.end();
    process.exit(1);
  }
}

startServer();
