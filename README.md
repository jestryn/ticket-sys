# Ticket Portal MVP

Internal ticket portal prototype for regulated environments. This repository includes:
- Fastify + TypeScript backend with PostgreSQL persistence
- React + Vite + MUI frontend
- DB-backed session auth and server-side RBAC
- DB-backed outbox worker with retries/dedupe/audit
- Attachment scanning stub + retention worker

## Tech Stack

- Node.js 20 (recommended)
- pnpm workspaces
- PostgreSQL 16 via Docker Compose
- Backend: Fastify 4, Knex, pg, zod, bcryptjs
- Frontend: Vite 5, React 18, TypeScript 5, MUI v5, MUI X Data Grid Community

MUI X Pro/Premium is **not** used in this MVP. Community edition only.

## Prerequisites

- Docker Desktop (or compatible Docker runtime) installed
- Node.js 20+
- pnpm 9+

Before running `pnpm dev`, make sure the Docker daemon is up:

```bash
docker info
```

If Docker is not running, start it first:

- macOS:
```bash
open -a Docker
```
- Linux (systemd):
```bash
sudo systemctl start docker
```
- Windows: start Docker Desktop from the Start menu.

Then run `docker info` again and continue once it succeeds.

## Environment Setup

1. Copy backend env:
```bash
cp backend/.env.example backend/.env
```

2. Copy frontend env:
```bash
cp frontend/.env.example frontend/.env
```

## Install

```bash
pnpm install
```

## One-Command Local Start

```bash
pnpm dev
```

Notes:
- Run this command from repository root: `ticket-sys/`
- First run may take longer because Docker pulls `postgres:16`

`pnpm dev` performs the following in order:
1. Starts PostgreSQL with `docker compose up -d`
2. Waits for DB readiness
3. Runs backend migrations
4. Runs backend seed data
5. Starts backend API, worker, and frontend together via `concurrently`

## URLs

- Frontend: http://localhost:5173
- Backend API: http://localhost:3000
- Health: http://localhost:3000/api/health

## Quick Verification

After `pnpm dev` starts, verify:

```bash
curl -sS http://localhost:3000/api/health
```

Expected response:

```json
{"ok":true}
```

## Seeded Credentials

- `admin@example.local` / `Admin123!`
- `dev@example.local` / `Dev123!`
- `req@example.local` / `Req123!`

## Core Behavior

- Sessions are server-side in `sessions` table.
- Cookie name: `tp_session` (httpOnly, sameSite=lax, secure=false local).
- RBAC enforced server-side:
  - `requester`: own tickets only
  - `dev`: all tickets + workflow operations
  - `admin`: dev permissions + admin management + audit
- Comments support public/internal visibility.
- Attachments:
  - max 10 MB
  - extension allowlist
  - randomized stored filename
  - sha256 stored
  - upload enqueues `ScanRequested`
  - only `Clean` attachments can be downloaded
- Outbox:
  - dedupe by unique `(event_type, entity_type, entity_id, payload_hash)`
  - retry with exponential backoff up to 8 attempts
  - send success/failure audit events
- Retention:
  - daily worker sweep
  - attachments older than 365 days are deleted and audited

## Notification Configuration

No Slack/SMTP values are hardcoded or read from env vars.

Configure integrations in UI:
- `Admin -> Notifications`

Stored in DB:
- `notification_settings`
- `notification_recipients`

Secrets are redacted in API responses after save:
- `slack_webhook_url` never returned
- `smtp_password` never returned
- response includes:
  - `slack_webhook_configured`
  - `smtp_password_configured`

## Upload Storage

Uploads are stored under:
- `backend/uploads`

This directory is created at runtime and gitignored.

## Repository Layout

- `backend/` API, migrations, seeds, workers
- `frontend/` React app
- `docker-compose.yml` PostgreSQL 16 service
- `package.json` workspace scripts including one-command `pnpm dev`

## Notes

- This MVP intentionally uses a pluggable notification dispatch approach with DB-backed outbox and auditing.
- For production/on-prem deployment, replace prototype transport stubs with approved Slack/SMTP transport adapters.

## Troubleshooting

1. Docker daemon is not running
- Symptom: `Cannot connect to the Docker daemon ...`
- Fix: start Docker Desktop, then re-run:
```bash
pnpm dev
```

2. Port `3000` already in use
- Symptom: backend fails with `EADDRINUSE ... port 3000`
- Find process:
```bash
lsof -nP -iTCP:3000 -sTCP:LISTEN
```
- Stop that process, then re-run:
```bash
pnpm dev
```

3. Port `5173` already in use
- Symptom: Vite logs `Port 5173 is in use, trying another one...`
- This project expects frontend on `http://localhost:5173` (matches backend CORS).
- Find process:
```bash
lsof -nP -iTCP:5173 -sTCP:LISTEN
```
- Stop that process, then re-run:
```bash
pnpm dev
```
