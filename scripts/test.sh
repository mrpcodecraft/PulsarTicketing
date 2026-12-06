#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKEND_DIR="$PROJECT_ROOT/backend"
FRONTEND_DIR="$PROJECT_ROOT/frontend"

cd "$PROJECT_ROOT"

if [ ! -f "$BACKEND_DIR/.env" ]; then
  echo "==> Creating backend/.env from backend/.env.example..."
  cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
fi

if [ ! -d "$PROJECT_ROOT/node_modules" ] || [ ! -d "$BACKEND_DIR/node_modules" ] || [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  echo "==> Installing workspace dependencies..."
  npm run install:all
fi

# Start local MySQL/MariaDB service on Linux when available and not yet listening
if command -v mysqladmin >/dev/null 2>&1; then
  DB_HOST_VAL=$(grep -E '^DB_HOST=' "$BACKEND_DIR/.env" | cut -d '=' -f2- || echo "127.0.0.1")
  DB_PORT_VAL=$(grep -E '^DB_PORT=' "$BACKEND_DIR/.env" | cut -d '=' -f2- || echo "3306")
  if ! mysqladmin ping -h "${DB_HOST_VAL:-127.0.0.1}" -P "${DB_PORT_VAL:-3306}" --silent >/dev/null 2>&1; then
    if command -v service >/dev/null 2>&1; then
      echo "==> Starting local MySQL service..."
      service mysql start >/dev/null 2>&1 || service mariadb start >/dev/null 2>&1 || true
    fi
  fi
fi

echo "==> Running TypeScript checks (backend & frontend)..."
npm run typecheck

echo "==> Building backend & frontend..."
npm run build

echo "==> Running backend & frontend test suites..."
npm run test
