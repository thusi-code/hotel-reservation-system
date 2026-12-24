const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
  authenticate,
  trustedOrigin,
  validateLogin,
  fail
} = require("../middleware/auth");

const { lifetime } = require("../services/auth");

async function login(req, res) {
  const { username, password } = req.body;

  const result = await req.app.locals.auth.login(username, password);

  if (!result) return fail(res, 401, "Invalid username or password");

  res.cookie("access_token", result.token, {
    ...req.app.locals.authConfig.cookie,
    maxAge: lifetime * 1000
  });

  res.json({
    success: true,
    message: "Login successful",
    data: {
      user: result.user
    }
  });
}

function logout(req, res) {
  req.app.locals.auth.revoke(req.auth);

  res.clearCookie("access_token", req.app.locals.authConfig.cookie);

  res.json({
    success: true,
    message: "Logout successful"
  });
}

module.exports = function authRoutes() {
  const router = express.Router();

  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many login attempts. Please try again later."
    }
  });

  router.post(
    "/login",
    trustedOrigin,
    limit,
    express.json({ limit: "8kb" }),
    validateLogin,
    login
  );

  router.get("/me", authenticate, (req, res) => {
    res.json({
      success: true,
      data: {
        user: req.user
      }
    });
  });

  router.post("/logout", trustedOrigin, authenticate, logout);

  return router;
};