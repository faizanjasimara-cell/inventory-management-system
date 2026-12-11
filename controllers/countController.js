
const db = require("../config/db");

// 1. CREATE A NEW STOCK COUNT
exports.createStockCount = async (req, res) => {
    const companyId = Number(req.user.company_id);
    const locationId = Number(req.body.location_id);

    if (
        !Number.isSafeInteger(companyId) ||
        companyId <= 0 ||
        !Number.isSafeInteger(locationId) ||
        locationId <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Valid location_id is required"
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // Verify location belongs to logged-in company
        const [locations] = await connection.query(
            `SELECT id FROM locations
             WHERE id = ? AND company_id = ?`,
            [locationId, companyId]
        );

        if (locations.length === 0) {
            const error = new Error("Location not found for this company");
            error.statusCode = 404;
            throw error;
        }

        // Get and lock current stock
        const [stocks] = await connection.query(
            `SELECT item_id, quantity
             FROM stock_balances
             WHERE company_id = ?
             AND location_id = ?
             ORDER BY item_id
             FOR UPDATE`,
            [companyId, locationId]
        );

        if (stocks.length === 0) {
            const error = new Error("No inventory found at this location");
            error.statusCode = 400;
            throw error;
        }

        // Create stock count
        const [result] = await connection.query(
            `INSERT INTO stock_counts
             (company_id, location_id)
             VALUES (?, ?)`,
            [companyId, locationId]
        );

        const countId = result.insertId;

        // Save system quantities
        for (const stock of stocks) {
            await connection.query(
                `INSERT INTO stock_count_items
                 (company_id, stock_count_id, item_id,
                  system_quantity)
                 VALUES (?, ?, ?, ?)`,
                [
                    companyId,
                    countId,
                    stock.item_id,
                    stock.quantity
                ]
            );
        }

        await connection.commit();

        res.status(201).json({
            success: true,
            message: "Stock count created successfully",
            stock_count_id: countId,
            status: "OPEN",
            total_products: stocks.length
        });

    } catch (error) {
        if (connection) await connection.rollback();

        res.status(error.statusCode || 400).json({
            success: false,
            message: error.message
        });

    } finally {
        if (connection) connection.release();
    }
};


// 2. ENTER PHYSICAL STOCK QUANTITY
exports.updateCountItem = async (req, res) => {
    const companyId = Number(req.user.company_id);
    const countId = Number(req.params.id);
    const itemId = Number(req.params.itemId);
    const physicalQuantity = Number(req.body.physical_quantity);

    if (
        !Number.isSafeInteger(companyId) ||
        companyId <= 0 ||
        !Number.isSafeInteger(countId) ||
        countId <= 0 ||
        !Number.isSafeInteger(itemId) ||
        itemId <= 0 ||
        req.body.physical_quantity === null ||
        req.body.physical_quantity === undefined ||
        !Number.isFinite(physicalQuantity) ||
        physicalQuantity < 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid count, item or physical quantity"
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // Check count status and company ownership
        const [counts] = await connection.query(
            `SELECT id, status
             FROM stock_counts
             WHERE id = ? AND company_id = ?
             FOR UPDATE`,
            [countId, companyId]
        );

        if (counts.length === 0) {
            const error = new Error("Stock count not found");
            error.statusCode = 404;
            throw error;
        }

        if (counts[0].status !== "OPEN") {
            const error = new Error("This stock count is not open");
            error.statusCode = 400;
            throw error;
        }

        // Update physical quantity and difference
        const [result] = await connection.query(
            `UPDATE stock_count_items
             SET physical_quantity = ?,
                 difference = ? - system_quantity
             WHERE stock_count_id = ?
             AND company_id = ?
             AND item_id = ?`,
            [
                physicalQuantity,
                physicalQuantity,
                countId,
                companyId,
                itemId
            ]
        );

        if (result.affectedRows === 0) {
            const error = new Error(
                "Item not found in this stock count"
            );
            error.statusCode = 404;
            throw error;
        }

        await connection.commit();

        res.json({
            success: true,
            message: "Physical quantity recorded successfully",
            item_id: itemId,
            physical_quantity: physicalQuantity
        });

    } catch (error) {
        if (connection) await connection.rollback();

        res.status(error.statusCode || 400).json({
            success: false,
            message: error.message
        });

    } finally {
        if (connection) connection.release();
    }
};


// 3. VIEW STOCK COUNT DETAILS
exports.getStockCount = async (req, res) => {
    const companyId = Number(req.user.company_id);
    const countId = Number(req.params.id);

    if (
        !Number.isSafeInteger(companyId) ||
        companyId <= 0 ||
        !Number.isSafeInteger(countId) ||
        countId <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid company or count ID"
        });
    }

    try {
        const [counts] = await db.query(
            `SELECT *
             FROM stock_counts
             WHERE id = ? AND company_id = ?`,
            [countId, companyId]
        );

        if (counts.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Stock count not found"
            });
        }

        const [items] = await db.query(
            `SELECT
                sci.item_id,
                i.name AS product_name,
                i.sku,
                sci.system_quantity,
                sci.physical_quantity,
                sci.difference
             FROM stock_count_items sci
             JOIN items i
                ON i.id = sci.item_id
                AND i.company_id = sci.company_id
             WHERE sci.stock_count_id = ?
             AND sci.company_id = ?`,
            [countId, companyId]
        );

        res.json({
            success: true,
            count: counts[0],
            items
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// 4. APPROVE STOCK COUNT AND ADJUST INVENTORY
exports.approveStockCount = async (req, res) => {
    const companyId = Number(req.user.company_id);
    const countId = Number(req.params.id);

    if (
        !Number.isSafeInteger(companyId) ||
        companyId <= 0 ||
        !Number.isSafeInteger(countId) ||
        countId <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid company or count ID"
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // Lock stock count
        const [counts] = await connection.query(
            `SELECT *
             FROM stock_counts
             WHERE id = ? AND company_id = ?
             FOR UPDATE`,
            [countId, companyId]
        );

        if (counts.length === 0) {
            const error = new Error("Stock count not found");
            error.statusCode = 404;
            throw error;
        }

        if (counts[0].status !== "OPEN") {
            const error = new Error("Stock count is already processed");
            error.statusCode = 400;
            throw error;
        }

        // Get all count items
        const [items] = await connection.query(
            `SELECT *
             FROM stock_count_items
             WHERE stock_count_id = ?
             AND company_id = ?
             ORDER BY item_id`,
            [countId, companyId]
        );

        if (items.length === 0) {
            throw new Error("No items found in stock count");
        }

        // Ensure every item has been physically counted
        for (const item of items) {
            if (item.physical_quantity === null) {
                throw new Error(
                    `Physical count missing for item ${item.item_id}`
                );
            }
        }

        // Process each adjustment
        for (const item of items) {

            // Lock current stock
            const [stocks] = await connection.query(
                `SELECT quantity
                 FROM stock_balances
                 WHERE company_id = ?
                 AND location_id = ?
                 AND item_id = ?
                 FOR UPDATE`,
                [
                    companyId,
                    counts[0].location_id,
                    item.item_id
                ]
            );

            if (stocks.length === 0) {
                throw new Error(
                    `Stock record missing for item ${item.item_id}`
                );
            }

            // Prevent applying an outdated count
            const currentStock = Number(stocks[0].quantity);
            const recordedStock = Number(item.system_quantity);

            if (Math.abs(currentStock - recordedStock) > 0.0005) {
                throw new Error(
                    `Stock changed after counting item ${item.item_id}. Please create a new count.`
                );
            }

            const difference =
                Number(item.physical_quantity) - recordedStock;

            // No adjustment required
            if (difference === 0) {
                continue;
            }

            // Update stock balance
            const [updateResult] = await connection.query(
                `UPDATE stock_balances
                 SET quantity = ?
                 WHERE company_id = ?
                 AND location_id = ?
                 AND item_id = ?`,
                [
                    item.physical_quantity,
                    companyId,
                    counts[0].location_id,
                    item.item_id
                ]
            );

            if (updateResult.affectedRows !== 1) {
                throw new Error("Stock adjustment failed");
            }

            // Record adjustment in immutable ledger
            await connection.query(
                `INSERT INTO movements
                 (company_id, location_id, item_id,
                  movement_type, quantity_delta,
                  reference_type, reference_id)
                 VALUES (?, ?, ?, 'COUNT_ADJUSTMENT',
                         ?, 'STOCK_COUNT', ?)`,
                [
                    companyId,
                    counts[0].location_id,
                    item.item_id,
                    difference,
                    countId
                ]
            );
        }

        // Mark count as approved
        await connection.query(
            `UPDATE stock_counts
             SET status = 'APPROVED',
                 approved_at = CURRENT_TIMESTAMP
             WHERE id = ? AND company_id = ?`,
            [countId, companyId]
        );

        await connection.commit();

        res.json({
            success: true,
            message: "Stock count approved and adjustments recorded"
        });

    } catch (error) {
        if (connection) await connection.rollback();

        res.status(error.statusCode || 400).json({
            success: false,
            message: error.message
        });

    } finally {
        if (connection) connection.release();
    }
};
