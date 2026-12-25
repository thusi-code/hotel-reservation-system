const express = require("express");
const { authenticate, authorize } = require("../middleware/auth");
const { dashboard } = require("../services/dashboard");

// Dashboard routes
module.exports = function dashboardRoutes(db) {
  const router = express.Router();

  // Retrieve role-based dashboard data
  router.get("/", authenticate, authorize("receptionist", "manager"), async (req, res) => {
    const data = await dashboard(db, req.user.role);
    res.json({ success: true, data });
  });

  return router;
};