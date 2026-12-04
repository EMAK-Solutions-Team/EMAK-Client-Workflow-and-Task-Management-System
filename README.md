# EMAK Client Workflow and Task Management System

EMAK is a web application for managing architectural projects, tasks, deadlines, and team communication.

## Current functionality

- JWT login for Manager, Team Member, and Client users
- Persistent browser sessions validated through the API
- Protected role-based dashboard routes
- Logout and invalid-login handling
- PostgreSQL user storage with a local fallback for development
- Manager project creation, editing, listing, and deletion
- Project milestones, dates, clients, and status tracking
- Read-only Team Member project access and client-filtered access
- Persistent task comments for Managers and assigned Team Members
- Manager-only project reports with milestones, tasks, and progress summaries
- Automated deadline reminders delivered to a free local Mailpit inbox
- Automated authentication, authorization, and project tests

## Project structure

- `backend`: Express, TypeScript, PostgreSQL, and JWT authentication
- `frontend`: React, TypeScript, Vite, and role-based routing

## Local setup

Requires Node.js 20 or newer and npm.

### Backend

```bash
cd backend
cp .env.example .env
npm install
npm run db:schema
npm run dev
```

Set `DATABASE_URL` and `JWT_SECRET` in `backend/.env`. The API runs at `http://localhost:4000`.

### Local deadline-reminder inbox

Start Mailpit from the repository root:

```bash
docker compose up -d mailpit
```

Mailpit receives local development emails at `http://localhost:8025`. It does not deliver mail to real external inboxes and does not require a paid account.

Copy the reminder settings from `backend/.env.example` into `backend/.env`, then apply the updated schema:

```bash
cd backend
npm run db:schema
```

When `DEADLINE_REMINDERS_ENABLED=true`, the backend checks at startup and then every 60 minutes. For a demo, trigger the same check manually:

```bash
npm run reminders:run
```

An incomplete task is eligible when its due-date deadline, treated as 11:59 p.m. in `America/Toronto`, is no more than 24 hours away. Each task receives only one reminder for a given due date. Open Mailpit to view the recipient, subject, and message.

### Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

The frontend runs at `http://localhost:5173`.

## Test accounts

| Role | Email | Password |
| --- | --- | --- |
| Manager | `manager@emak.ca` | `manager123` |
| Team Member | `member@emak.ca` | `member123` |
| Client | `client@emak.ca` | `client123` |

## Run the tests

Inside the `backend` folder, run:

```bash
npm test
```

The tests check login, role permissions, projects, tasks, comments, reports, and deadline reminders.

## Main API routes

- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/projects`
- `GET /api/projects/:id`
- `GET /api/projects/:id/report` (Manager)
- `POST /api/projects` (Manager)
- `PUT /api/projects/:id` (Manager)
- `DELETE /api/projects/:id` (Manager)
- `GET /api/projects/clients` (Manager)
- `GET /api/tasks/:id/comments` (Manager or assigned Team Member)
- `POST /api/tasks/:id/comments` (Manager or assigned Team Member)
- `GET /api/health`

## Team members

- Emilio Conde Ludena
- Mehak Gill
- Arnav Chachra
- Kasper Luboinski
