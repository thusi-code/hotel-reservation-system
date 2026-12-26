const express = require("express");

const { authenticate, authorize, trustedOrigin, fail } = require("../middleware/auth");
const { validId, validateGuest: validate, bookingEligible } = require("../validation");
const { guestService } = require("../services/guests");

const optional = ["email", "nationality", "address"];
const fields = ["full_name", "phone", "identity_type", "identity_number", ...optional];

function validateBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body) || !Object.keys(body).length) {
    return "Provide at least one field to save.";
  }

  for (const [key, value] of Object.entries(body)) {
    if (!fields.includes(key)) return "The request contains unsupported fields.";
    if (optional.includes(key) && value === null) continue;
    if (typeof value !== "string" || value.includes("\0")) {
      return "Provide valid text for " + key + ".";
    }

    const trimmed = value.trim();
    body[key] = optional.includes(key) && !trimmed ? null : trimmed;
  }

  if (body.identity_type) body.identity_type = body.identity_type.toLowerCase();
  if (body.identity_number) body.identity_number = body.identity_number.toUpperCase();
}

function validateRequest(req, res, next) {
  const { id } = req.params;
  if (id !== undefined && !validId(id)) {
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

  router.get("/:id", read, async (req, res) => {
    const guest = await service.find(req.params.id, { editing: req.user.role === "receptionist" });
    if (!guest) return fail(res, 404, "Guest not found.");

    res.json({ success: true, data: { guest, bookingEligible: bookingEligible(guest) } });
  });

  router.get("/:id/reservations", read, async (req, res) => {
    const guest = await service.find(req.params.id, { summary: true });
    if (!guest) return fail(res, 404, "Guest not found.");

    const reservations = await service.history(req.params.id);
    res.json({ success: true, data: { guest, reservations } });
  });

  async function save(req, res) {
    const { id } = req.params;
    const error = validateBody(req.body);
    if (error) return fail(res, 400, error);

    const existing = id ? await service.find(id, { editing: true }) : null;
    if (id && !existing) return fail(res, 404, "Guest not found.");
    const version = req.get("X-Guest-Version");
    if (id && version !== undefined && version !== existing.version) {
      return fail(res, 409, "Guest details changed. Reopen the guest and try again.");
    }

    const record = { ...existing, ...req.body };
    const errors = validate(record);
    if (record.address && record.address !== existing?.address && Array.from(record.address).length > 500) {
      errors.address = "Address must contain at most 500 characters.";
    }
    if (Object.keys(errors).length) {
      return res.status(400).json({ success: false, message: "Validation failed", errors });
    }

    const confirmed = req.get("X-Confirm-Duplicate-Identity") === "true";
    const { guest, duplicate } = await service.save(record, id, confirmed);
    if (duplicate) {
      return res.status(409).json({
        success: false,
        code: "POSSIBLE_DUPLICATE_IDENTITY",
        message: "Another guest has matching document details. Review before saving."
      });
    }

    if (!guest) return fail(res, 409, "Guest details changed. Reopen the guest and try again.");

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
