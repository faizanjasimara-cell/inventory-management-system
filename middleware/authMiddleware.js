
const jwt = require("jsonwebtoken");

const authenticate = (req, res, next) => {
    try {
        // 1. Get Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                success: false,
                message: "Authorization header missing"
            });
        }

        // 2. Extract Bearer token
        const parts = authHeader.trim().split(/\s+/);

        if (parts.length !== 2 || parts[0] !== "Bearer") {
            return res.status(401).json({
                success: false,
                message: "Invalid authorization format"
            });
        }

        const token = parts[1].trim();

        // 3. Check token
        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Token is empty"
            });
        }

        // 4. Debug information (does not print the actual token)
        console.log("========== JWT DEBUG ==========");
        console.log("Token exists:", Boolean(token));
        console.log("Token length:", token.length);
        console.log("JWT sections:", token.split(".").length);
        console.log("Token starts with Bearer:", token.startsWith("Bearer"));
        console.log("Token contains quotes:", token.includes('"'));

        // 5. Check JWT secret
        if (!process.env.JWT_SECRET) {
            console.log("JWT_SECRET is missing");

            return res.status(500).json({
                success: false,
                message: "JWT secret is missing"
            });
        }

        // 6. Verify JWT
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // 7. Store user information
        req.user = decoded;

        console.log("JWT verification successful");
        console.log("User ID:", decoded.id);
        console.log("Company ID:", decoded.company_id);
        console.log("Role:", decoded.role);
        console.log("===============================");

        next();

    } catch (error) {
        console.log("========== JWT ERROR ==========");
        console.log("Error name:", error.name);
        console.log("Error message:", error.message);
        console.log("===============================");

        return res.status(401).json({
            success: false,
            message: "Invalid or expired token",
            error: error.message
        });
    }
};

module.exports = authenticate;
