# Ecommerce Backend

This is the backend for the Ecommerce Admin Dashboard, providing a REST API built with Node.js, Express, TypeScript, and Prisma.

## Setup Steps

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your database details and JWT secrets.
3. Run migrations to setup the database:
   ```bash
   npx prisma migrate dev
   ```
4. Seed the database with initial permissions, roles, and users:
   ```bash
   npx prisma db seed
   ```
5. Start the development server:
   ```bash
   npm run dev
   ```

## Seeded Account Credentials

- **Super Administrator:**
  - Email: `admin@ecommerce.com`
  - Password: `admin123`

## Token Strategy

The application uses an **Authorization: Bearer header** strategy for transmitting the short-lived access token, and issues a long-lived refresh token. Tokens are verified via the global `authGuard` middleware.

## Module Status

- **Authentication:** Complete
- **Permission:** Complete
- **Role:** Complete
- **User:** Complete
- **Media:** Complete
- **Category:** Complete
- **Brand:** Complete
- **Attribute:** Complete
- **Product:** Complete
