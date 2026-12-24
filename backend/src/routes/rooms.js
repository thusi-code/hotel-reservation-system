const express = require("express");

const {
  authenticate,
  authorize,
  trustedOrigin,
  fail
} = require("../middleware/auth");
const { roomService } = require("../services/rooms");

const roomFields = ["room_number", "room_type_id", "capacity", "nightly_rate", "is_active"];
const typeFields = ["name", "description"];

function validInteger(value) {
  return Number.isInteger(value) && value > 0 && value <= 2147483647;
}

function validId(value) {
  return typeof value === "string" && /^[1-9]\d{0,9}$/.test(value) && validInteger(Number(value));
}

function validText(value) {
  return typeof value === "string" && !value.includes("\0");
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  if (value.startsWith("0000")) return false;

  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateBody(body, editing, isType) {
  if (!body || typeof body !== "object" || Array.isArray(body) || !Object.keys(body).length) {
    return "Provide at least one field to save.";
  }

  const fields = isType ? typeFields : roomFields;
  if (Object.keys(body).some(key => !fields.includes(key))) {
    return "The request contains unsupported fields.";
  }

  const key = isType ? "name" : "room_number";
  const limit = isType ? 50 : 10;
  const label = isType ? "Room type name" : "Room number";

  if (!editing || Object.hasOwn(body, key)) {
    if (!validText(body[key]) || !body[key].trim()) return label + " is required.";
    body[key] = body[key].trim();
    if (Array.from(body[key]).length > limit) {
      return label + " must contain at most " + limit + " characters.";
    }
  }

  if (isType) {
    if (body.description != null && !validText(body.description)) {
      return "Description must be text or null.";
    }
    return;
  }

  if ((!editing || "room_type_id" in body) && !validInteger(body.room_type_id)) {
    return "Select a valid room type.";
  }

  if ((!editing || "capacity" in body) && !validInteger(body.capacity)) {
    return "Capacity must be a whole number from 1 to 2147483647.";
  }

  if (!editing || "nightly_rate" in body) {
    const rate = body.nightly_rate;
    if (
      !["number", "string"].includes(typeof rate) ||
      !/^\d{1,8}(\.\d{1,2})?$/.test(String(rate)) ||
      Number(rate) <= 0
    ) {
      return "Nightly rate must be between 0.01 and 99999999.99 with at most two decimal places.";
    }
  }

  if ("is_active" in body && typeof body.is_active !== "boolean") {
    return "Active status must be a boolean.";
  }
}

function validateQuery(query, availability) {
  const allowed = availability
    ? ["arrival", "departure", "room_type_id"]
    : ["search", "room_type_id", "is_active"];

  if (Object.keys(query).some(key => !allowed.includes(key))) {
    return "Unsupported query parameter.";
  }

  if (query.room_type_id !== undefined && !validId(query.room_type_id)) {
    return "Invalid room type ID.";
  }

  if (availability) {
    if (!validDate(query.arrival) || !validDate(query.departure)) {
      return "Enter valid arrival and departure dates in YYYY-MM-DD format.";
    }
    if (query.departure <= query.arrival) return "Departure must be after arrival.";
    return;
  }

  if (query.search !== undefined && !validText(query.search)) return "Invalid room search.";
  if (query.is_active !== undefined && !["true", "false"].includes(query.is_active)) {
    return "Active status must be true or false.";
  }
}

module.exports = function roomRoutes(db) {
  const router = express.Router();
  const service = roomService(db);
  const read = [authenticate, authorize("manager", "receptionist")];
  const write = [authenticate, authorize("manager"), trustedOrigin, express.json()];

  function list(availability) {
    return async (req, res) => {
      const query = req.query;
      const error = validateQuery(query, availability);
      if (error) return fail(res, 400, error);

      const rooms = availability
        ? await service.availableRooms(query)
        : await service.listRooms(query);

      res.json({ success: true, data: { rooms } });
    };
  }

  function save(isType) {
    const label = isType ? "Room type" : "Room";
    const key = isType ? "roomType" : "room";
    const persist = isType ? service.saveType : service.saveRoom;

    return async (req, res) => {
      const { id } = req.params;
      if (id !== undefined && !validId(id)) return fail(res, 400, "Invalid record ID.");

      const error = validateBody(req.body, Boolean(id), isType);
      if (error) return fail(res, 400, error);

      try {
        const record = await persist(req.body, id);
        if (!record) return fail(res, 404, label + " not found.");

        res.status(id ? 200 : 201).json({
          success: true,
          message: label + (id ? " updated successfully." : " created successfully."),
          data: { [key]: record }
        });
      } catch (error) {
        if (error.code === "23505") {
          const field = isType ? "Room type name" : "Room number";
          return fail(res, 409, field + " already exists.");
        }
        if (error.code === "23503") return fail(res, 400, "Room type does not exist.");
        if (["23514", "23502", "22003", "22001", "22021"].includes(error.code)) {
          return fail(res, 400, "Check the supplied field values.");
        }
        throw error;
      }
    };
  }

  router.get("/room-types", read, async (req, res) => {
    const roomTypes = await service.listTypes();
    res.json({ success: true, data: { roomTypes } });
  });

  router.post("/room-types", write, save(true));
  router.patch("/room-types/:id", write, save(true));

  router.get("/rooms/availability", read, list(true));
  router.get("/rooms", read, list(false));
  router.post("/rooms", write, save(false));
  router.patch("/rooms/:id", write, save(false));

  return router;
};
