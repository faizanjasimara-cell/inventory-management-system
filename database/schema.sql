
USE inventory_management;

-- 1. Companies
CREATE TABLE companies (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Locations
CREATE TABLE locations (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    company_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(150) NOT NULL,
    address VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uq_location_company (company_id, id),

    FOREIGN KEY (company_id)
        REFERENCES companies(id)
);

-- 3. Items
CREATE TABLE items (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    company_id BIGINT UNSIGNED NOT NULL,
    sku VARCHAR(100) NOT NULL,
    name VARCHAR(150) NOT NULL,
    unit VARCHAR(30) DEFAULT 'pcs',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uq_item_company (company_id, id),
    UNIQUE KEY uq_company_sku (company_id, sku),

    FOREIGN KEY (company_id)
        REFERENCES companies(id)
);

-- 4. Current stock balances
CREATE TABLE stock_balances (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    company_id BIGINT UNSIGNED NOT NULL,
    location_id BIGINT UNSIGNED NOT NULL,
    item_id BIGINT UNSIGNED NOT NULL,
    quantity DECIMAL(12,3) NOT NULL DEFAULT 0,

    UNIQUE KEY uq_stock (company_id, location_id, item_id),

    FOREIGN KEY (company_id, location_id)
        REFERENCES locations(company_id, id),

    FOREIGN KEY (company_id, item_id)
        REFERENCES items(company_id, id),

    CHECK (quantity >= 0)
);

-- 5. Immutable stock movement ledger
CREATE TABLE movements (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    company_id BIGINT UNSIGNED NOT NULL,
    location_id BIGINT UNSIGNED NOT NULL,
    item_id BIGINT UNSIGNED NOT NULL,

    movement_type ENUM(
        'OPENING',
        'TRANSFER_OUT',
        'TRANSFER_IN',
        'COUNT_ADJUSTMENT'
    ) NOT NULL,

    quantity_delta DECIMAL(12,3) NOT NULL,

    reference_type VARCHAR(30),
    reference_id BIGINT UNSIGNED,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (company_id, location_id)
        REFERENCES locations(company_id, id),

    FOREIGN KEY (company_id, item_id)
        REFERENCES items(company_id, id),

    CHECK (quantity_delta <> 0),

    INDEX idx_movement_reference (reference_type, reference_id)
);

-- 6. Transfers
CREATE TABLE transfers (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    company_id BIGINT UNSIGNED NOT NULL,
    from_location_id BIGINT UNSIGNED NOT NULL,
    to_location_id BIGINT UNSIGNED NOT NULL,

    status ENUM(
        'PENDING',
        'COMPLETED',
        'CANCELLED'
    ) DEFAULT 'PENDING',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,

    UNIQUE KEY uq_transfer_company (company_id, id),

    FOREIGN KEY (company_id, from_location_id)
        REFERENCES locations(company_id, id),

    FOREIGN KEY (company_id, to_location_id)
        REFERENCES locations(company_id, id),

    CHECK (from_location_id <> to_location_id)
);

-- 7. Transfer items
CREATE TABLE transfer_items (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    company_id BIGINT UNSIGNED NOT NULL,
    transfer_id BIGINT UNSIGNED NOT NULL,
    item_id BIGINT UNSIGNED NOT NULL,
    quantity DECIMAL(12,3) NOT NULL,

    FOREIGN KEY (company_id, transfer_id)
        REFERENCES transfers(company_id, id),

    FOREIGN KEY (company_id, item_id)
        REFERENCES items(company_id, id),

    CHECK (quantity > 0)
);

-- 8. Stock counts
CREATE TABLE stock_counts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    company_id BIGINT UNSIGNED NOT NULL,
    location_id BIGINT UNSIGNED NOT NULL,

    status ENUM(
        'OPEN',
        'APPROVED',
        'CANCELLED'
    ) DEFAULT 'OPEN',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_at TIMESTAMP NULL,

    UNIQUE KEY uq_count_company (company_id, id),

    FOREIGN KEY (company_id, location_id)
        REFERENCES locations(company_id, id)
);

-- 9. Stock count items
CREATE TABLE stock_count_items (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    company_id BIGINT UNSIGNED NOT NULL,
    stock_count_id BIGINT UNSIGNED NOT NULL,
    item_id BIGINT UNSIGNED NOT NULL,

    system_quantity DECIMAL(12,3) NOT NULL,
    physical_quantity DECIMAL(12,3) NULL,
    difference DECIMAL(12,3) NULL,

    FOREIGN KEY (company_id, stock_count_id)
        REFERENCES stock_counts(company_id, id),

    FOREIGN KEY (company_id, item_id)
        REFERENCES items(company_id, id),

    UNIQUE KEY uq_count_item (stock_count_id, item_id),

    CHECK (system_quantity >= 0),
    CHECK (physical_quantity IS NULL OR physical_quantity >= 0)
);

-- Prevent editing movement history
DELIMITER $$

CREATE TRIGGER prevent_movement_update
BEFORE UPDATE ON movements
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'Movement ledger cannot be updated';
END$$

CREATE TRIGGER prevent_movement_delete
BEFORE DELETE ON movements
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'Movement ledger cannot be deleted';
END$$

DELIMITER ;
