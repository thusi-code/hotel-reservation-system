const { parse } = require("cookie");

const { validPassword } = require("../services/password");
const { staffRole } = require("../services/auth");

function fail(res, status, message) {
  return res.status(status).json({
    success: false,
    message
  });
}

function trustedOrigin(req, res, next) {
  if (req.get("Origin") !== req.app.locals.authConfig.origin)
    return fail(res, 403, "Forbidden");

  next();
}

function validateLogin(req, res, next) {
  const { username, password } = req.body || {};
  const errors = {};

  if (typeof username !== "string" || !username.trim())
    errors.username = "Username is required";
  else if (
    Array.from(username.trim()).length > 50 ||
    username.includes("\0")
  ) {
    errors.username = "Invalid username";
  }

  if (!validPassword(password)) {
    errors.password =
      typeof password === "string" && password.length
        ? "Password exceeds 72 bytes"
        : "Password is required";
  }

  if (Object.keys(errors).length) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors
    });
  }

  req.body.username = username.trim();

  next();
}

async function authenticate(req, res, next) {
  const token = parse(req.headers.cookie || "").access_token;
  const session = await req.app.locals.auth.session(token);

  if (!session) return fail(res, 401, "Authentication required");

  req.user = session.user;
  req.auth = session;

  next();
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return fail(res, 401, "Authentication required");

    if (!staffRole(req.user.role) || !roles.includes(req.user.role))
      return fail(res, 403, "Forbidden");

    next();
  };
}

module.exports = {
  authenticate,
  authorize,
  trustedOrigin,
  validateLogin,
  fail
};