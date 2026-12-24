# APIGuard

APIGuard detects breaking changes between two sample JSON API responses and shows which screens or services are affected.

**Problem:** a backend developer renames or removes a field, and a screen that uses it breaks. APIGuard shows this before release.

## Features

- Register, log in and log out; users see only their own data
- Manage projects, endpoints and consumers (screens or services)
- Save an approved (baseline) JSON response for each endpoint
- Compare a new response: removed or type-changed fields are breaking, added fields are safe
- List affected consumers, including when a parent object or array changes
- Keep check history and approve a response as the new baseline
- Reject outdated or simultaneous approvals with `409 Conflict`

## Technologies

- **Frontend:** React 19, React Router 7, Vite 6, plain CSS
- **Backend:** Node.js, Express 5, Mongoose, bcrypt, JSON Web Tokens, Helmet
- **Database:** MongoDB
- **Testing:** node:test, Supertest, mongodb-memory-server

## Architecture

```mermaid
flowchart LR
  UI[React client] -->|REST + JWT| API[Express API]
  API --> Logic[compareJson + findAffectedConsumers]
  API --> DB[(MongoDB)]
```

```text
server/src/{config,models,routes,controllers,middleware,validators,utils}
server/tests
client/src/{api,components,pages,context}
```

## Setup

Requires Node.js, npm and a MongoDB connection string (for example, MongoDB Atlas).

```bash
git clone https://github.com/KavitaSinghPanwar/APIGuard.git
cd APIGuard
npm --prefix server install
npm --prefix client install
cp server/.env.example server/.env
```

Set `MONGODB_URI`, `JWT_SECRET` and `PORT=5001` in `server/.env` (macOS often uses port 5000 for AirPlay). Never commit this file.

## Run

In two terminals:

```bash
npm --prefix server run dev
npm --prefix client run dev
```

Open http://localhost:5173.

## Test and build

```bash
npm --prefix server test
npm --prefix client run build
```

Last reported results: 24 server tests passed, 0 failed, and the client build succeeded. There are no automated frontend tests.

## API

All routes need a login token except register, login, logout and health.

| Area | Routes |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Projects | `GET, POST /api/projects`; `GET, PUT, DELETE /api/projects/:id` |
| Endpoints | `GET, POST /api/projects/:projectId/endpoints`; `GET, PUT, DELETE /api/endpoints/:id` |
| Consumers | `GET, POST /api/endpoints/:endpointId/consumers`; `PUT, DELETE /api/consumers/:id` |
| Checks | `GET, POST /api/endpoints/:endpointId/checks`; `GET /api/checks/:id`; `POST /api/checks/:id/approve` |
| Health | `GET /api/health` |

## Screenshots

![Login](screenshots/01-login.png)

![Projects](screenshots/02-projects.png)

![Project detail](screenshots/03-project-detail.png)

![Breaking changes](screenshots/04-endpoint-detail.png)

![Rejected old approval](screenshots/05-stale-approval-409.png)

![Mobile layout](screenshots/06-mobile-project.png)

## Known limitations

- Only the first item of each array is compared, and empty arrays are not compared
- A change to or from `null` counts as breaking
- Responses are pasted manually, with a 1 MB request limit
- Logout removes the token on the client; the token is not revoked on the server
- The token is stored in `localStorage`
- The baseline and the check's approved flag are saved separately
- `npm install` in `server` reported 2 critical vulnerabilities, not yet reviewed

## AI development experience

I used Antigravity to speed up scaffolding and boilerplate code, while I designed the architecture, defined the breaking-change rules and conflict-handling logic, reviewed every module, and verified behavior through automated tests. I also used Code0 for the targeted security and concurrency reviews below.

## Code0 Usage

## Code0 Usage

### Task 1: Authorization & Data Isolation Review
- **Prompt:** Can an authenticated user view or modify another user's resources?
- **Finding:** Code0 confirmed that queries are properly scoped by owner ID.
- **Verification:** I ran an automated access-control test suite to validate cross-user isolation; all assertions passed.
- **Outcome:** Verified secure—no code changes required.

### Task 2: Concurrent Approval Race Condition
- **Prompt:** Can two simultaneous approval requests both succeed for the same check?
- **Finding:** Code0 flagged that the approval flow was non-atomic and vulnerable to race conditions.
- **Verification:** I reproduced the issue locally—both concurrent requests returned `200 OK` across 5/5 test runs before the fix.
- **Outcome:** I refactored the logic to use an atomic MongoDB update. Re-running the concurrency test confirmed one request succeeds (`200 OK`) while the second is rejected (`409 Conflict`).

### Task 3: End-to-End "Run Check" Execution Trace
- **Prompt:** Trace the full lifecycle from clicking **Run Check** to persisting the result in MongoDB.
- **Finding:** Code0 mapped the request across the React UI, API client, Express route, controller, diff utilities, and `Check` Mongoose model.
- **Verification:** I traced the four core files manually from the UI trigger through to `Check.create` and confirmed the request chain.
- **Outcome:** Verified—the end-to-end flow matches Code0's trace, and auth middleware executes ahead of the controller.
