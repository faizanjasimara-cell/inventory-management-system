
const express = require("express");
const router = express.Router();

const {
    createTransfer,
    completeTransfer
} = require("../controllers/transferController");

const authenticate = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");

router.use(authenticate);

router.post(
    "/",
    authorize("ADMIN", "MANAGER", "STAFF"),
    createTransfer
);

router.post(
    "/:id/complete",
    authorize("ADMIN", "MANAGER"),
    completeTransfer
);

module.exports = router;
