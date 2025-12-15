# Simple Wallet Service

A clean, production-ready NestJS wallet service with comprehensive transaction management and idempotency support.

## Features

- **Wallet Management**: Create USD wallets with unique identifiers
- **Fund Operations**: Add funds to wallets with validation
- **Transfers**: Move funds between wallets with balance checks
- **Transaction History**: Complete audit trail of all operations

## Table of Contents

- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Running the Application](#running-the-application)
- [Testing](#testing)
- [API Endpoints](#api-endpoints)
- [Assumptions](#assumptions)

## Tech Stack

- **Framework**: NestJS 11.x
- **Language**: TypeScript 5.7
- **Validation**: class-validator & class-transformer
- **Testing**: Jest with ts-jest
- **Storage**: In-memory (Map-based)
- **ID Generation**: UUID v4

## Prerequisites

- Node.js 18.x or higher
- npm 9.x or higher

## Installation

1. **Clone the repository** (or extract the provided files)

```bash
cd simple-wallet-service
```

2. **Install dependencies**

```bash
npm install
```

## Running the Application

### Development Mode (with hot reload)

```bash
npm run start:dev
```

The server will start on `http://localhost:3000`

### Production Mode

```bash
# Build the application
npm run build

# Start the production server
npm run start:prod
```

### Debug Mode

```bash
npm run start:debug
```

## Testing

### Run all tests

```bash
npm test
```

### Run tests in watch mode

```bash
npm run test:watch
```

### Run tests with coverage

```bash
npm run test:cov
```

### Test Results

The project includes **59 comprehensive unit tests** covering:

-  Wallet creation with unique IDs
-  Wallet funding with validation
-  Money transfers with balance checks
-  Transaction history tracking
-  Idempotency for fund and transfer operations
-  Error handling for all edge cases
-  Currency validation
-  Complex multi-wallet scenarios

## 📡 API Endpoints

### Base URL

```
http://localhost:3000
```

### 1. Create Wallet

**POST** `/wallets`

Creates a new wallet with USD currency and zero balance.

**Request Body:**

```json
{
  "currency": "USD"
}
```

**Response (201):**

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "currency": "USD",
  "balance": 0,
  "createdAt": "2025-12-14T10:30:00.000Z"
}
```

**Validation Errors (400):**

- Currency must be "USD"

---

### 2. Get Wallet Details

**GET** `/wallets/:id`

Retrieves wallet information and complete transaction history.

**Path Parameters:**

- `id` - Wallet UUID

**Response (200):**

```json
{
  "wallet": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "currency": "USD",
    "balance": 150.5,
    "createdAt": "2025-12-14T10:30:00.000Z"
  },
  "transactions": [
    {
      "id": "trans-001",
      "walletId": "550e8400-e29b-41d4-a716-446655440000",
      "amount": 200,
      "type": "FUND",
      "date": "2025-12-14T10:31:00.000Z"
    },
    {
      "id": "trans-002",
      "walletId": "550e8400-e29b-41d4-a716-446655440000",
      "amount": -49.5,
      "type": "TRANSFER",
      "date": "2025-12-14T10:32:00.000Z",
      "referenceWalletId": "660e8400-e29b-41d4-a716-446655440001"
    }
  ]
}
```

**Error Responses:**

- `404` - Wallet not found

---

### 3. Fund Wallet

**POST** `/wallets/:id/fund`

Adds funds to a wallet. Supports idempotency via header.

**Path Parameters:**

- `id` - Wallet UUID

**Headers (Optional):**

- `idempotency-key` - Unique string to prevent duplicate operations

**Request Body:**

```json
{
  "amount": 100.5
}
```

**Response (200):**

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "currency": "USD",
  "balance": 100.5,
  "createdAt": "2025-12-14T10:30:00.000Z"
}
```

**Validation Errors (400):**

- Amount must be a positive number
- Amount is required

**Error Responses:**

- `404` - Wallet not found

**Idempotency:**
If you provide the same `idempotency-key` in multiple requests, the operation executes only once. Subsequent requests return the current wallet state.

---

### 4. Transfer Between Wallets

**POST** `/wallets/:id/transfer`

Transfers funds from sender wallet to receiver wallet. Supports idempotency.

**Path Parameters:**

- `id` - Sender wallet UUID

**Headers (Optional):**

- `idempotency-key` - Unique string to prevent duplicate transfers

**Request Body:**

```json
{
  "toWalletId": "660e8400-e29b-41d4-a716-446655440001",
  "amount": 50.25
}
```

**Response (200):**

```json
{
  "sender": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "currency": "USD",
    "balance": 49.75,
    "createdAt": "2025-12-14T10:30:00.000Z"
  },
  "receiver": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "currency": "USD",
    "balance": 50.25,
    "createdAt": "2025-12-14T10:35:00.000Z"
  }
}
```

**Validation Errors (400):**

- Amount must be a positive number
- toWalletId must be a valid UUID
- Insufficient funds
- Cannot transfer to same wallet
- Currency mismatch between wallets

**Error Responses:**

- `404` - Sender wallet not found
- `404` - Receiver wallet not found

**Idempotency:**
Use the `idempotency-key` header to ensure transfers execute only once, even if retried.

---

##  Assumptions

### 1. Currency Support

- **Assumption**: Only USD currency is supported
- **Rationale**: Simplifies implementation while meeting requirements
- **Impact**: Easy to extend to multi-currency with exchange rates later

### 2. In-Memory Storage

- **Assumption**: Data persistence not required for this exercise
- **Rationale**: Keeps dependencies minimal and setup simple
- **Impact**: All data lost on application restart

### 3. Balance Precision

- **Assumption**: JavaScript number type is sufficient for USD amounts
- **Rationale**: Suitable for the demonstration scope
- **Production Note**: Use Decimal.js or store cents as integers

### 4. Idempotency Key Storage

- **Assumption**: Idempotency keys stored forever in memory
- **Rationale**: Prevents duplicate operations
- **Production Note**: Should have TTL and persistent storage

### 5. Transaction Atomicity

- **Assumption**: Operations are synchronous and single-threaded
- **Rationale**: In-memory operations are atomic in Node.js
- **Production Note**: Need proper transaction management with real DB

### 6. Wallet Ownership

- **Assumption**: No authentication/authorization required
- **Rationale**: Out of scope for this exercise
- **Production Note**: Must add user authentication and ownership checks

### 7. Transfer Fees

- **Assumption**: No transaction fees
- **Rationale**: Not mentioned in requirements
- **Easy to add**: Deduct fee percentage before transfer

### 8. Concurrent Requests

- **Assumption**: Node.js single-threaded model handles in-memory state
- **Production Note**: Need distributed locks for multi-instance deployments

### 9. Input Validation

- **Assumption**: class-validator catches all input errors
- **Rationale**: Comprehensive validation at controller level
- **Coverage**: Currency, amounts, UUIDs, positive numbers

### 10. Transaction Ordering

- **Assumption**: Transactions stored in chronological order
- **Implementation**: Array push maintains order
- **Query**: Latest transactions appear last in array

