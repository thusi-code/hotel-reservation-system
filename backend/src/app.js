const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const authConfig = require("./config/auth");
const { authService } = require("./services/auth");
const authRoutes = require("./routes/auth");
const roomRoutes = require("./routes/rooms");
const reservationRoutes = require("./routes/reservations");
const guestRoutes = require("./routes/guests");
const reportRoutes = require("./routes/reports");
const { fail } = require("./middleware/auth");

function createApp(db) {
  const app = express();
  const config = authConfig(process.env);

  app.locals.authConfig = config;
  app.locals.auth = authService(db, config.secret);

  app.use(helmet());

  const privatePaths = ["/api/auth", "/api/rooms", "/api/room-types", "/api/guests", "/api/reservations"];
  app.use([...privatePaths, "/api/reports", "/api/occupancy"], (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  app.use(
    cors({
      origin: [config.origin],
      credentials: true
    })
  );

  app.use("/api/auth", authRoutes());
  app.use("/api", roomRoutes(db));
  app.use("/api/guests", guestRoutes(db));

  app.use("/api/reservations", reservationRoutes(db));
  app.use("/api", reportRoutes(db));

  app.get("/api/health", (req, res) => {
    res.json({
      success: true,
      message: "Hotel Reservation API is running"
    });
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) return res.end();

    if (error.type && error.status >= 400 && error.status < 500) {
      return fail(res, 400, "Validation failed");
    }

    return fail(res, 500, "Internal server error");
  });

  return app;
}

module.exports = createApp;
