const express = require("express");
const { authenticate, authorize, trustedOrigin, fail } = require("../middleware/auth");
const { validId, validInteger, validText, validDate, stayError } = require("../validation");
const { reservationService, ReservationError, sorts, transitions } = require("../services/reservations");

const filters = {
  search: value => validText(value) && value.length <= 255,
  status: value => value === "confirmed" || Object.hasOwn(transitions, value),
  room_type_id: validId,
  arrival_date: validDate,
  departure_date: validDate,
  page: validId,
  page_size: value => validId(value) && Number(value) <= 100,
  sort: value => Object.hasOwn(sorts, value),
  direction: value => ["asc", "desc"].includes(value)
};

module.exports = function reservationRoutes(db) {
  const router = express.Router();
  const service = reservationService(db);
  router.use(authenticate, authorize("receptionist", "manager"));
  router.param("id", (req, res, next, id) => {
    if (!validId(id)) return fail(res, 400, "Invalid reservation ID.");
    next();
  });

  router.get("/", async (req, res) => {
    const query = req.query;
    for (const [key, value] of Object.entries(query)) {
      if (!Object.hasOwn(filters, key) || typeof value !== "string" || !filters[key](value)) {
        return fail(res, 400, "Invalid reservation filter or pagination parameter.");
      }
    }
    res.json({ success: true, data: await service.list(query) });
  });

  router.get("/calendar", async (req, res) => {
    const query = req.query;
    const allowed = ["search", "status", "room_type_id", "arrival_date", "departure_date"];
    if (!query.arrival_date || !query.departure_date ||
        Object.entries(query).some(([key, value]) =>
          !allowed.includes(key) || typeof value !== "string" || !filters[key](value)) ||
        query.arrival_date >= query.departure_date) {
      return fail(res, 400, "Invalid calendar range or reservation filter.");
    }
    res.json({ success: true, data: { reservations: await service.calendar(query) } });
  });

  function read(key, load) {
    return async (req, res) => {
      const result = await load(req.params.id);
      if (!result) return fail(res, 404, "Reservation not found.");
      res.json({ success: true, data: { [key]: result } });
    };
  }
  router.get("/:id", read("reservation", service.details));
  router.get("/:id/events", read("events", service.events));

  router.post("/", authorize("receptionist"), trustedOrigin, express.json(), async (req, res) => {
    const body = req.body;
    if (!body || Object.keys(body).length !== 4 ||
        !validInteger(body.guest_id) || !validInteger(body.room_id)) {
      return fail(res, 400, "Provide a valid guest, room and stay dates.");
    }
    const error = stayError(body.arrival_date, body.departure_date);
    if (error) return fail(res, 400, error);
    const reservation = await service.create(req.user, body);
    res.status(201).json({ success: true, data: { reservation } });
  });

  router.post("/:id/transition", trustedOrigin, express.json(), async (req, res) => {
    const status = req.body?.status;
    if (typeof status !== "string" || !Object.hasOwn(transitions, status) ||
        Object.keys(req.body).length !== 1) {
      return fail(res, 400, "Provide a valid target status.");
    }
    if (status !== "cancelled" && req.user.role !== "receptionist") {
      return fail(res, 403, "Only receptionists can check guests in or out.");
    }
    const reservation = await service.transition(req.user, req.params.id, status);
    res.json({ success: true, data: { reservation } });
  });

  router.use((error, req, res, next) => {
    if (error instanceof ReservationError) return fail(res, error.status, error.message);
    if (error.code === "23P01") return fail(res, 409, "Room no longer available. Select another room.");
    if (error.code === "22003") return fail(res, 400, "The stay exceeds the supported booking amount.");
    next(error);
  });
  return router;
};
