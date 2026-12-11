
const express = require("express");

const router = express.Router();

const {
    createStockCount,
    updateCountItem,
    getStockCount,
    approveStockCount
} = require("../controllers/countController");

const authenticate = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");

// Apply authentication to all count routes
router.use(authenticate);

// Create a new stock count
router.post(
    "/",
    authorize("ADMIN", "MANAGER", "STAFF"),
    createStockCount
);

// Enter physical quantity
router.patch(
    "/:id/items/:itemId",
    authorize("ADMIN", "MANAGER", "STAFF"),
    updateCountItem
);

// View stock count
router.get(
    "/:id",
    authorize("ADMIN", "MANAGER", "STAFF"),
    getStockCount
);

// Approve stock count
router.post(
    "/:id/approve",
    authorize("ADMIN", "MANAGER"),
    approveStockCount
);

module.exports = router;
