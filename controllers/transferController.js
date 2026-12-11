
const db = require("../config/db");

// CREATE A TRANSFER REQUEST
exports.createTransfer = async (req, res) => {
    const company_id = Number(req.user.company_id);

    console.log("TRANSFER CONTROLLER REACHED");
    console.log("Company ID:", company_id);
    console.log("Request body:", req.body);

    const { from_location_id, to_location_id, items } = req.body;

    if (
        !Number.isSafeInteger(company_id) ||
        !Number.isSafeInteger(Number(from_location_id)) ||
        !Number.isSafeInteger(Number(to_location_id)) ||
        !Array.isArray(items) ||
        items.length === 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid transfer details"
        });
    }

    const fromLocation = Number(from_location_id);
    const toLocation = Number(to_location_id);

    if (fromLocation === toLocation) {
        return res.status(400).json({
            success: false,
            message: "Source and destination must be different"
        });
    }

    // Validate all items before starting the transaction
    for (const item of items) {
        if (
            !Number.isSafeInteger(Number(item.item_id)) ||
            !Number.isFinite(Number(item.quantity)) ||
            Number(item.quantity) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid item or quantity"
            });
        }
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [result] = await connection.query(
            `INSERT INTO transfers
            (company_id, from_location_id, to_location_id)
            VALUES (?, ?, ?)`,
            [company_id, fromLocation, toLocation]
        );

        const transferId = result.insertId;

        for (const item of items) {
            await connection.query(
                `INSERT INTO transfer_items
                (company_id, transfer_id, item_id, quantity)
                VALUES (?, ?, ?, ?)`,
                [
                    company_id,
                    transferId,
                    Number(item.item_id),
                    Number(item.quantity)
                ]
            );
        }

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Transfer request created",
            transfer_id: transferId,
            status: "PENDING"
        });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Create transfer error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not create transfer"
        });

    } finally {
        if (connection) connection.release();
    }
};


// COMPLETE A TRANSFER
exports.completeTransfer = async (req, res) => {
    const company_id = Number(req.user.company_id);
    const transferId = Number(req.params.id);

    if (
        !Number.isSafeInteger(company_id) ||
        !Number.isSafeInteger(transferId)
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid company or transfer ID"
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // Lock transfer record belonging to this company
        const [transfers] = await connection.query(
            `SELECT * FROM transfers
             WHERE id = ? AND company_id = ?
             FOR UPDATE`,
            [transferId, company_id]
        );

        if (transfers.length === 0) {
            throw new Error("Transfer not found");
        }

        const transfer = transfers[0];

        if (transfer.status !== "PENDING") {
            throw new Error("Transfer is not pending");
        }

        // Get transfer products
        const [items] = await connection.query(
            `SELECT * FROM transfer_items
             WHERE transfer_id = ? AND company_id = ?`,
            [transferId, company_id]
        );

        if (items.length === 0) {
            throw new Error("Transfer has no items");
        }

        // Process each product
        for (const item of items) {

            // Lock source stock
            const [stock] = await connection.query(
                `SELECT quantity FROM stock_balances
                 WHERE company_id = ?
                 AND location_id = ?
                 AND item_id = ?
                 FOR UPDATE`,
                [
                    company_id,
                    transfer.from_location_id,
                    item.item_id
                ]
            );

            if (
                stock.length === 0 ||
                Number(stock[0].quantity) < Number(item.quantity)
            ) {
                throw new Error(
                    `Insufficient stock for item ${item.item_id}`
                );
            }

            // Deduct from source location
            const [updateResult] = await connection.query(
                `UPDATE stock_balances
                 SET quantity = quantity - ?
                 WHERE company_id = ?
                 AND location_id = ?
                 AND item_id = ?
                 AND quantity >= ?`,
                [
                    item.quantity,
                    company_id,
                    transfer.from_location_id,
                    item.item_id,
                    item.quantity
                ]
            );

            if (updateResult.affectedRows !== 1) {
                throw new Error("Stock deduction failed");
            }

            // Add to destination location
            await connection.query(
                `INSERT INTO stock_balances
                (company_id, location_id, item_id, quantity)
                VALUES (?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                quantity = quantity + VALUES(quantity)`,
                [
                    company_id,
                    transfer.to_location_id,
                    item.item_id,
                    item.quantity
                ]
            );

            // Record source movement
            await connection.query(
                `INSERT INTO movements
                (company_id, location_id, item_id,
                 movement_type, quantity_delta,
                 reference_type, reference_id)
                VALUES (?, ?, ?, 'TRANSFER_OUT', ?, 'TRANSFER', ?)`,
                [
                    company_id,
                    transfer.from_location_id,
                    item.item_id,
                    -Number(item.quantity),
                    transferId
                ]
            );

            // Record destination movement
            await connection.query(
                `INSERT INTO movements
                (company_id, location_id, item_id,
                 movement_type, quantity_delta,
                 reference_type, reference_id)
                VALUES (?, ?, ?, 'TRANSFER_IN', ?, 'TRANSFER', ?)`,
                [
                    company_id,
                    transfer.to_location_id,
                    item.item_id,
                    item.quantity,
                    transferId
                ]
            );
        }

        // Mark transfer completed
        await connection.query(
            `UPDATE transfers
             SET status = 'COMPLETED',
                 completed_at = CURRENT_TIMESTAMP
             WHERE id = ? AND company_id = ?`,
            [transferId, company_id]
        );

        await connection.commit();

        return res.json({
            success: true,
            message: "Transfer completed successfully"
        });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Complete transfer error:", error);

        return res.status(400).json({
            success: false,
            message: error.message
        });

    } finally {
        if (connection) connection.release();
    }
};
