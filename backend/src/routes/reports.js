const express = require("express");
const { authenticate, authorize, fail } = require("../middleware/auth");
const { validDate, validId, validText } = require("../validation");
const { transitions, sorts } = require("../services/reservations");
const { report } = require("../services/reports");

const detailFilters = {
  status: value => value === "confirmed" || Object.hasOwn(transitions, value),
  search: value => validText(value) && value.length <= 255,
  sort: value => Object.hasOwn(sorts, value) || value === "nightly_rate_snapshot",
  direction: value => ["asc", "desc"].includes(value),
  page: validId,
  page_size: value => validId(value) && Number(value) <= 100,
  batch: value => value === "csv"
};

module.exports = function reportRoutes(db) {
  const router = express.Router();
  const manager = [authenticate, authorize("manager")];

  router.get("/occupancy", manager, async (req, res) => {
    const { date } = req.query;
    if (!validDate(date) || Object.keys(req.query).length !== 1) {
      return fail(res, 400, "Provide a valid occupancy date.");
    }
    const data = await report(db, "count", { start: date, end: date });
    res.json({ success: true, data: { date, booked_room_count: data.booked } });
  });

  for (const kind of ["occupancy", "revenue", "reservations"]) {
    router.get("/reports/" + kind, manager, async (req, res) => {
      const query = req.query;
      const allowed = { start: validDate, end: validDate, room_type_id: validId };
      if (kind === "reservations") Object.assign(allowed, detailFilters);
      if (!query.start || !query.end || Object.entries(query).some(([key, value]) =>
        !Object.hasOwn(allowed, key) || typeof value !== "string" || !allowed[key](value)) ||
        query.start > query.end || Date.parse(query.end) - Date.parse(query.start) > 365 * 86400000) {
        return fail(res, 400, "Use valid report filters and a range of up to 366 days.");
      }
      const data = await report(db, kind, query);
      if (!data) return fail(res, 400, "Unknown room type.");
      res.json({ success: true, data });
    });
  }
  return router;
};
