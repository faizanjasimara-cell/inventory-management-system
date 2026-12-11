const express = require("express");
const cors = require("cors");
require("dotenv").config();

const db = require("./config/db");

const app = express();

app.use(cors());
app.use(express.json());

// Home route
app.get("/", (req, res) => {
    res.send("Inventory Management API is running!");
});

// Database connection test
app.get("/api/health", async (req, res) => {
    try {
        const [result] = await db.query("SELECT 1 AS connected");

        res.json({
            success: true,
            message: "Server and MySQL connected successfully!",
            database: result[0].connected
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Database connection failed",
            error: error.message
        });
    }
});
 //temporary test route
app.get("/api/test-transfer", (req, res) => {
    res.json({
        success: true,
        message: "Transfer route is connected correctly"
    });
});

const PORT = process.env.PORT || 5000;

const transferRoutes = require("./routes/transferRoutes");
app.use("/api/transfers", transferRoutes);

const countRoutes = require("./routes/countRoutes");
app.use("/api/counts", countRoutes);

const authRoutes = require("./routes/authRoutes");
app.use("/api/auth", authRoutes);

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});