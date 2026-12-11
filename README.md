
# Inventory Management System

A backend inventory management system built using Node.js, Express.js, and MySQL.

This project implements two important inventory management modules: stock transfers between locations and stock counts with inventory adjustments.

## Tech Stack

- Node.js
- Express.js
- MySQL
- JavaScript
- JWT Authentication
- bcryptjs
- Postman

## Modules Implemented

### 1. Stock Transfers (Module 5)

This module manages stock transfers between different warehouse locations.

**Features:**
- Create a stock transfer request.
- Transfer stock between two locations.
- Validate available stock before completing a transfer.
- Update stock balances at both locations.
- Record stock movements in the inventory ledger.
- Prevent duplicate transfer completion.
- Use database transactions for safe stock updates.

**Transfer Workflow:**

1. Create a transfer request.
2. Transfer receives PENDING status.
3. Complete the transfer.
4. Deduct stock from the source location.
5. Add stock to the destination location.
6. Record TRANSFER_OUT and TRANSFER_IN movements.
7. Update transfer status to COMPLETED.

### 2. Stock Counts (Module 6)

This module manages physical stock verification and inventory adjustments.

**Features:**
- Create a stock count for a warehouse location.
- Capture the current system stock.
- Record physical stock quantities.
- Calculate differences between system and physical stock.
- Approve stock counts.
- Automatically adjust inventory balances.
- Record adjustments in the movement ledger.
- Prevent duplicate stock count approval.

**Stock Count Workflow:**

1. Create a stock count.
2. System captures current stock quantities.
3. Enter physical stock quantities.
4. Calculate the stock difference.
5. Approve the stock count.
6. Update inventory balances.
7. Record COUNT_ADJUSTMENT in the ledger.

## Authentication

The APIs use JSON Web Token (JWT) authentication.

- Login to obtain an access token.
- Include the token in the Authorization header.
- Use Bearer Token authentication for protected routes.
- Role-based authorization controls access to operations.

## API Endpoints

### Stock Transfers

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/transfers` | Create transfer |
| POST | `/api/transfers/:id/complete` | Complete transfer |

### Stock Counts

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/counts` | Create stock count |
| PATCH | `/api/counts/:id/items/:itemId` | Record physical quantity |
| GET | `/api/counts/:id` | View stock count |
| POST | `/api/counts/:id/approve` | Approve stock count |

## Testing

The APIs were tested using Postman.

### Transfer Module
- Successfully created transfer requests.
- Successfully completed transfers.
- Verified stock updates at source and destination.
- Tested duplicate transfer completion rejection.

### Stock Count Module
- Successfully created stock counts.
- Successfully recorded physical quantities.
- Successfully approved stock counts.
- Verified stock adjustments in MySQL.
- Verified COUNT_ADJUSTMENT ledger entries.
- Tested duplicate stock count approval rejection.

## Example Final Stock Verification

| Location | Item ID | Quantity |
|---|---|---:|
| Delhi Warehouse | 1 | 60 |
| Mumbai Warehouse | 1 | 55 |

### Example Movement Ledger

| Movement Type | Quantity Change | Reference ID |
|---|---:|---:|
| COUNT_ADJUSTMENT | -3 | 3 |

## Running the Project

1. Clone the repository:

   ```bash
   git clone YOUR_REPOSITORY_URL
   ```

2. Open the project folder:

   ```bash
   cd inventory-management-system
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Create a `.env` file and configure your database credentials and JWT secret.

5. Start the server:

   ```bash
   node server.js
   ```

6. The server runs on:

   ```text
   http://localhost:5000
   ```

## Security

- Passwords are hashed using bcryptjs.
- JWT authentication protects API routes.
- Role-based authorization restricts sensitive operations.
- Database transactions maintain consistency during stock transfers and adjustments.
- Environment variables are used for sensitive configuration.

## Project Status

**Implemented and tested:** 

- Module 5 – Stock Transfers
- Module 6 – Stock Counts

