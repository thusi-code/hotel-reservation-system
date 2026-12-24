const express = require("express");

const { authenticate, authorize, trustedOrigin, fail } = require("../middleware/auth");
const { guestService } = require("../services/guests");

const fields = ["full_name", "phone", "email"];

function validateBody(body, editing) {
  if (!body || typeof body !== "object" || Array.isArray(body) || !Object.keys(body).length) {
    return "Provide at least one field to save.";
  }
  if (Object.keys(body).some(key => !fields.includes(key))) {
    return "The request contains unsupported fields.";
  }

  for (const key of fields) {
    if (editing && !Object.hasOwn(body, key)) continue;
    if (key === "email" && body.email == null) {
      body.email = null;
      continue;
    }

    const value = body[key];
    if (typeof value !== "string" || value.includes("\0")) {
      return "Provide valid text for " + key + ".";
    }
    body[key] = value.trim();
  }

  const { full_name, phone, email } = body;
  if (full_name !== undefined && (!full_name || Array.from(full_name).length > 100)) {
    return "Enter a full name of up to 100 characters.";
  }
  if (phone !== undefined && (phone.length > 20 || !/^\+?[\d ().-]*\d[\d ().-]*$/.test(phone))) {
    return "Enter a phone number of up to 20 characters.";
  }
  if (email && (Array.from(email).length > 255 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email))) {
    return "Enter a valid email address of up to 255 characters.";
  }
  if (email === "") body.email = null;
}

function validateRequest(req, res, next) {
  const { id } = req.params;
  if (id !== undefined && (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647)) {
    return fail(res, 400, "Invalid guest ID.");
  }

  const allowSearch = req.method === "GET" && !id;
  if (Object.keys(req.query).some(key => !allowSearch || key !== "search")) {
    return fail(res, 400, "Unsupported query parameter.");
  }
  next();
}

module.exports = function guestRoutes(db) {
  const router = express.Router();
  const service = guestService(db);
  const read = [authenticate, authorize("receptionist", "manager"), validateRequest];
  const write = [
    authenticate,
    authorize("receptionist"),
    trustedOrigin,
    validateRequest,
    express.json()
  ];

  router.get("/", read, async (req, res) => {
    const { search = "" } = req.query;
    if (typeof search !== "string" || search.includes("\0") || Array.from(search.trim()).length > 255) {
      return fail(res, 400, "Invalid guest search.");
    }

    const guests = await service.list(search.trim());
    res.json({ success: true, data: { guests } });
  });

  async function loadGuest(req, res, next) {
    const guest = await service.find(req.params.id);
    if (!guest) return fail(res, 404, "Guest not found.");

    res.locals.guest = guest;
    next();
  }

  router.get("/:id", read, loadGuest, (req, res) => {
    res.json({ success: true, data: { guest: res.locals.guest } });
  });

  router.get("/:id/reservations", read, loadGuest, async (req, res) => {
    const reservations = await service.history(req.params.id);
    res.json({ success: true, data: { guest: res.locals.guest, reservations } });
  });

  async function save(req, res) {
    const { id } = req.params;
    const error = validateBody(req.body, Boolean(id));
    if (error) return fail(res, 400, error);

    const guest = await service.save(req.body, id);
    if (!guest) return fail(res, 404, "Guest not found.");

    res.status(id ? 200 : 201).json({
      success: true,
      message: id ? "Guest updated successfully." : "Guest registered successfully.",
      data: { guest }
    });
  }

  router.post("/", write, save);
  router.patch("/:id", write, save);

  return router;
};
