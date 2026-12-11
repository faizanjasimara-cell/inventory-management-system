const db = require("../config/db");
const bcrypt = require("bcryptjs");

async function createAdmin() {
    try {
        const password = "Faizan@123";

        const hashedPassword = await bcrypt.hash(password, 12);

        await db.query(
            `INSERT INTO users
            (company_id, name, email, password, role)
            VALUES (?, ?, ?, ?, ?)`,
            [
                1,
                "Company Admin",
                "faizanjasimara@gmail.com",
                hashedPassword,
                "ADMIN"
            ]
        );

        console.log("Admin account created!");

    } catch (error) {
        console.error(error.message);
    } finally {
        await db.end();
    }
}

createAdmin();