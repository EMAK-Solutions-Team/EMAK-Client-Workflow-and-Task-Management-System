# EMAK Client Workflow and Task Management System

A web-based project and task management platform designed for an architectural firm.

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

## Verification

PGlite is included as a backend development dependency so the PostgreSQL task tests run without a live test database. From the repository root, run:

```bash
cd backend
npm ci
npm test
```

Task tests use an isolated in-memory PostgreSQL database and do not require a running PostgreSQL server.

The test suite builds the backend and verifies authentication, role authorization, logout, project validation, Manager CRUD operations, read-only project access, assigned-task isolation, status/progress updates, task comments, read-only Manager task visibility, and project reports in both storage modes.

Project-report tests cover Manager-only access, forged tokens, authorization before data reads, task aggregation and rounding, milestone/deadline/activity isolation, refreshed reports after task updates and moves, deleting the last task, deleted projects, and sanitized repository failures.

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

## Task comments

Managers and the Team Member assigned to a task can list its comments with `GET /api/tasks/:id/comments`. They can add a comment by sending the following body to `POST /api/tasks/:id/comments`:

```json
{ "comment": "The revised design is ready for review." }
```

Each saved comment includes `id`, `taskId`, `authorId`, `authorName`, `comment`, and `createdAt`. Comments are required, trimmed, limited to 2,000 characters, and deleted automatically with their task. Clients receive `403`, while unrelated Team Members and unknown tasks receive `404`.

## Project report

Managers can request `GET /api/projects/:id/report` with an `Authorization: Bearer <token>` header. The read-only endpoint returns:

```json
{
  "success": true,
  "report": {
    "project": {},
    "tasks": [],
    "milestones": [],
    "upcomingDeadlines": [],
    "activity": [],
    "summary": {
      "totalTasks": 0,
      "completedTasks": 0,
      "completionPercentage": 0,
      "pendingTasks": 0,
      "overdueTasks": 0,
      "averageProgress": 0,
      "tasksByStatus": {
        "Pending": 0,
        "To Do": 0,
        "In Progress": 0,
        "Review": 0,
        "Completed": 0
      }
    }
  }
}
```

`project` contains the existing project details, including client, dates, status, and milestones. `tasks` contains all tasks belonging to that project, across all assignees. The report also includes:

- `milestones`: all project milestones, including completed milestones and those without due dates. These remain available in `project.milestones` as well.
- `upcomingDeadlines`: unfinished tasks, unfinished milestones, and the project's target completion date when the project is unfinished. Only dates on or after today in `America/Toronto` are included; items without a due date are excluded. All future dates are included, sorted by due date, then type, then ID. Each entry has `type` (`Project`, `Milestone`, or `Task`), `id`, `title`, and `dueDate`.
- `activity`: this project's existing creation and update history, newest first, including actor names, details, and timestamps.

For example, an upcoming deadline entry is:

```json
{ "type": "Milestone", "id": 1, "title": "Concept approval", "dueDate": "2026-11-30" }
```

The summary includes:

- `totalTasks`: all tasks in the project.
- `completedTasks`: tasks whose status is `Completed`.
- `completionPercentage`: `completedTasks / totalTasks * 100`, rounded to two decimal places, based on task status. For example, 2 completed tasks out of 6 returns `33.33`.
- `pendingTasks`: all unfinished tasks (`Pending`, `To Do`, `In Progress`, or `Review`), regardless of progress percentage.
- `overdueTasks`: unfinished tasks with a due date before today's date in `America/Toronto`. Tasks due today, tasks without a due date, and completed tasks are excluded. Overdue tasks are also included in `pendingTasks`.
- `averageProgress`: the arithmetic mean of task progress percentages, rounded to two decimal places.
- `tasksByStatus`: counts for each task status.

Projects with no tasks return `200 OK` with `tasks: []`. All task counts, every `tasksByStatus` count, `completionPercentage`, and `averageProgress` are numeric `0`. Project details, milestones, upcoming milestone/project deadlines, and activity are still included. This also applies after the project's last task is deleted.

Missing or invalid tokens return `401`; Team Members and Clients receive `403`. Invalid project IDs return `400` (IDs must be integers from 1 to 2147483647), and unknown projects return `404`.

## Planned features

- Document links

<sub>Team members: <span title="Emilio Conde Ludena">Emilio</span>, <span title="Mehak Gill">Mehak</span>, <span title="Arnav Chachra">Arnav</span>, <span title="Kasper Luboinski">Kasper</span></sub>
<br><sub><sup>*Hover for full name*</sup></sub>
