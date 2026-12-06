# DeskPulse

Multi-tenant ticketing platform built with Node.js, Express, MySQL, React, Material UI, and TypeScript.

## Architecture & Features

- **Multi-Tenant MySQL Schema** (`backend/src/db/schema.sql`)
  - `organizations`: Tenant workspaces (`id`, `name`, `slug`, `plan`, `status`).
  - `users`: User accounts (`id`, `email`, `password_hash`, `full_name`, `is_active`, `last_login_at`).
  - `organization_members`: Tenant memberships with RBAC roles (`owner`, `admin`, `agent`, `member`) and status (`active`, `invited`, `suspended`).
  - `refresh_tokens`: SHA-256 hashed single-use rotating refresh tokens scoped per `(user_id, organization_id)`.
- **Authentication & Sessions** (`backend/src/routes/auth.routes.ts`)
  - `POST /api/auth/signup`: Registers a user, creates their initial organization, and assigns `owner` membership in a transaction.
  - `POST /api/auth/login`: Authenticates credentials (with optional `organizationSlug`), returning a JWT access token and HttpOnly refresh cookie.
  - `POST /api/auth/refresh`: Rotates refresh tokens and re-validates active user and organization membership.
  - `POST /api/auth/logout`: Revokes the refresh token and clears the session cookie.
  - `GET /api/auth/me`: Returns the current user profile, active organization, and accessible organizations.
- **Organizations** (`backend/src/routes/organization.routes.ts`)
  - `GET /api/organizations`: Lists active organizations for the signed-in user.
  - `GET /api/organizations/current`: Returns current tenant metadata and membership statistics.
  - `POST /api/organizations`: Creates a new organization (`owner`) and switches the active session to it.
  - `PATCH /api/organizations/current`: Updates organization name or slug (`owner` or `admin`).
  - `POST /api/organizations/:id/switch`: Switches the active tenant context and rotates tokens.
- **Users CRUD** (`backend/src/routes/users.routes.ts`)
  - `GET /api/users`: Searches, filters (`role`, `status`), and paginates users within the active organization.
  - `GET /api/users/:id`: Retrieves a single user within the active organization.
  - `POST /api/users`: Creates a user in the active organization (`owner` or `admin`).
  - `PATCH /api/users/:id`: Updates user details, role, status, or password (`owner` or `admin`).
  - `DELETE /api/users/:id`: Removes a user from the active organization while protecting the last active owner.
- **React + Material UI Client**
  - In-memory JWT access token management with automatic `401` refresh retry (`frontend/src/api/client.ts`).
  - Sign-in, sign-up (user + organization creation), workspace overview, organization switcher/settings, and user management views.

## Getting Started

### Quick Start

```bash
# Start backend (http://localhost:4000) and frontend (http://localhost:5173)
./start.sh

# Or start with seeded demo data
./start.sh --seed
```

### Running Checks & Tests

```bash
./test.sh
```

### Manual Setup

1. Copy `backend/.env.example` to `backend/.env` and update MySQL credentials if needed.
2. Install dependencies:
   ```bash
   npm run install:all
   ```
3. Initialize the database schema:
   ```bash
   npm run db:init
   ```
4. Start both servers:
   ```bash
   npm run dev
   ```

## License

MIT
