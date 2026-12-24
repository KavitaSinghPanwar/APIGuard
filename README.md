# APIGuard

APIGuard is a simple MERN app that detects breaking changes between an approved baseline JSON API response and a new sample JSON response, and lists which screens or services (consumers) are affected.

---

## Features

- **Authentication & data isolation:** Register, log in, and log out using `bcrypt` password hashing and JWT (`Authorization: Bearer <token>`). Every user-owned document stores `owner`, so users can only access their own data.
- **Projects, endpoints, and consumers CRUD:** Create, view, edit, and delete projects, endpoints, and consumers with confirmation dialogs. Deleting a project cascades to its endpoints, consumers, and check history.
- **Baseline JSON responses:** Save and update an approved sample JSON response per endpoint (tracked with `hasBaseline` and `baselineVersion`, so values like `null` or `[]` still count as valid baselines).
- **Breaking-change detection:** Reuses `server/src/utils/compareJson.js` and keeps its exact change fields (`kind`: `removed`, `type_changed`, `added`; `breaking`: boolean).
  - `removed` and `type_changed` are breaking.
  - `added` is safe.
- **Affected-consumer matching:** Maps each breaking change to registered screens/services using dot-notation paths (`user.profile.email`, `items[].id`):
  - Exact field matches.
  - Removed or type-changed parent objects and arrays affecting nested used fields (without prefix false positives like `user` matching `username`).
  - Breaking changes at `(root)` mark **every** consumer of that endpoint as affected, even if `usedFields` is empty.
- **Check history & atomic baseline approval:** Saves every check with snapshotted `affectedConsumers` and lets you approve a check as the new baseline. Approval uses a single atomic `Endpoint.findOneAndUpdate` filtered by `_id`, `owner`, and `baselineVersion`, returning `409 Conflict` if a newer baseline was already saved or approved (including simultaneous requests).
- **Validation & error handling:** Plain JS input validators, central Express error handler (`400`, `401`, `404`, `409`, `413`, `500`), live JSON syntax and 1 MB size validation in the editor, and loading/empty/error states across all pages.
- **Responsive UI:** Plain CSS with no UI library, including a mobile layout (`max-width: 768px`).

---

## Technologies

- **Backend:** Node.js (CommonJS), Express 5, MongoDB with Mongoose 8, `bcrypt`, `jsonwebtoken`, `helmet`, `cors`, `dotenv`
- **Frontend:** React 19, Vite 6, React Router 7, plain CSS
- **Testing:** `node:test`, `node:assert`, `supertest`, `mongodb-memory-server`

---

## Architecture Diagram

```mermaid
flowchart LR
    User["User (Browser / Mobile)"] --> Client["React + Vite Client\n(client/src)"]
    Client -->|"HTTP / JSON\nAuthorization: Bearer JWT"| App["Express API\n(server/src/app.js)"]
    App --> MW["Middleware\n(auth, validate, errorHandler)"]
    MW --> Ctrl["Controllers\n(auth, project, endpoint, consumer, check)"]
    Ctrl --> Utils["Utils\n(compareJson.js, findAffectedConsumers.js)"]
    Ctrl --> Models["Mongoose Models\n(User, Project, Endpoint, Consumer, Check)"]
    Models --> DB[("MongoDB Atlas\n(or mongodb-memory-server in tests)")]
```

### Folder Structure

```text
APIGuard/
├── .gitignore
├── README.md
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/db.js
│   │   ├── models/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── validators/
│   │   └── utils/
│   └── tests/
│       ├── compareJson.test.js
│       ├── findAffectedConsumers.test.js
│       └── api.test.js
└── client/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── api/client.js
        ├── context/AuthContext.jsx
        ├── components/
        ├── pages/
        ├── App.jsx
        ├── main.jsx
        └── index.css
```

---

## Setup

### Prerequisites

- Node.js (tested on Node `v25.2.1`, npm `11.6.2`)
- A MongoDB Atlas cluster URI (or local MongoDB URI) for running the app

### 1. Install dependencies

```bash
npm --prefix server install
npm --prefix client install
```

### 2. Configure environment variables

Copy `server/.env.example` to `server/.env` and fill in your values (never commit `server/.env`):

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/apiguardian?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
MAX_PAYLOAD_SIZE=1mb
```

Optional: copy `client/.env.example` to `client/.env` if your API is not served via the Vite dev proxy (`http://localhost:5000`):

```env
VITE_API_URL=http://localhost:5000/api
```

---

## Run & Test Commands

### Run the app locally (two terminals)

```bash
# Terminal 1: backend (with watch mode)
npm --prefix server run dev

# Or without watch mode:
npm --prefix server start

# Terminal 2: frontend (Vite dev server at http://localhost:5173)
npm --prefix client run dev
```

*(Vite proxies `/api` requests to `http://127.0.0.1:5001` during local development — macOS reserves port `5000` for AirPlay Receiver. Set `PORT=5001` in `server/.env` if running on macOS.)*

### Build the frontend

```bash
npm --prefix client run build
```

Verified result: `✓ 55 modules transformed`, `✓ built in 596ms` (`dist/` generated with no errors or warnings).

### Run tests

All API tests use `mongodb-memory-server` and explicitly `delete process.env.MONGODB_URI` so they never connect to MongoDB Atlas. The first run downloads the MongoDB test binary once.

```bash
# Run all server unit and API tests
npm --prefix server test

# Run only the original compareJson tests
node --test server/tests/compareJson.test.js

# Run only the simultaneous-approval concurrency tests
node --test --test-name-pattern="simultaneously" server/tests/api.test.js
```

Verified results:
- `npm --prefix server test`: **24 passed, 0 failed** (`duration_ms 3108.951667`).
  - `compareJson.test.js`: 3 passed
  - `findAffectedConsumers.test.js`: 9 passed
  - `api.test.js`: 12 passed (Auth, cross-user access control, checks & error handling, `(root)` and parent matching, stale & simultaneous approvals, cascade delete)
- Simultaneous-approval tests (`Promise.all`): **0/5 runs passed** before the atomic fix (both tests returned `[200, 200]`), and **5/5 runs passed** after switching to atomic `Endpoint.findOneAndUpdate` (`[200, 409]`).
- Not run here: live end-to-end testing of the running UI against MongoDB Atlas.

---

## API Reference

All routes except `/api/health`, `/api/auth/register`, `/api/auth/login`, and `/api/auth/logout` require `Authorization: Bearer <token>`. Invalid or missing ownership returns `404` so other users' IDs are not leaked.

| Method | Path | Auth | Description | Status Codes |
|---|---|---|---|---|
| `GET` | `/api/health` | No | Health check | `200` |
| `POST` | `/api/auth/register` | No | Register a new user | `201`, `400`, `409` |
| `POST` | `/api/auth/login` | No | Log in and receive JWT | `200`, `400`, `401` |
| `POST` | `/api/auth/logout` | No | Stateless logout confirmation | `200` |
| `GET` | `/api/auth/me` | Yes | Get current user profile | `200`, `401`, `404` |
| `GET` | `/api/projects` | Yes | List user's projects (with `endpointCount`) | `200`, `401` |
| `POST` | `/api/projects` | Yes | Create a project | `201`, `400`, `401` |
| `GET` | `/api/projects/:id` | Yes | Get one project | `200`, `400`, `401`, `404` |
| `PUT` | `/api/projects/:id` | Yes | Update a project | `200`, `400`, `401`, `404` |
| `DELETE` | `/api/projects/:id` | Yes | Delete a project and its endpoints, consumers, and checks | `200`, `400`, `401`, `404` |
| `GET` | `/api/projects/:projectId/endpoints` | Yes | List endpoints in a project (with consumer count & latest check) | `200`, `400`, `401`, `404` |
| `POST` | `/api/projects/:projectId/endpoints` | Yes | Create an endpoint (optional `baselineResponse`) | `201`, `400`, `401`, `404` |
| `GET` | `/api/endpoints/:id` | Yes | Get one endpoint | `200`, `400`, `401`, `404` |
| `PUT` | `/api/endpoints/:id` | Yes | Update endpoint details and/or baseline (increments `baselineVersion`) | `200`, `400`, `401`, `404` |
| `DELETE` | `/api/endpoints/:id` | Yes | Delete an endpoint and its consumers and checks | `200`, `400`, `401`, `404` |
| `GET` | `/api/endpoints/:endpointId/consumers` | Yes | List consumers for an endpoint | `200`, `400`, `401`, `404` |
| `POST` | `/api/endpoints/:endpointId/consumers` | Yes | Create a consumer (`screen` or `service`, `usedFields`) | `201`, `400`, `401`, `404` |
| `PUT` | `/api/consumers/:id` | Yes | Update a consumer | `200`, `400`, `401`, `404` |
| `DELETE` | `/api/consumers/:id` | Yes | Delete a consumer | `200`, `400`, `401`, `404` |
| `GET` | `/api/endpoints/:endpointId/checks` | Yes | List check history (newest first) | `200`, `400`, `401`, `404` |
| `POST` | `/api/endpoints/:endpointId/checks` | Yes | Compare `newResponse` against baseline and save check | `201`, `400`, `401`, `404`, `413` |
| `GET` | `/api/checks/:id` | Yes | Get one check result | `200`, `400`, `401`, `404` |
| `POST` | `/api/checks/:id/approve` | Yes | Atomically approve check as the new baseline | `200`, `400`, `401`, `404`, `409` |

---

## Screenshots

### Login (Split-Screen Auth)
![APIGuard Login Screen](screenshots/01-login.png)

### Projects Dashboard
![APIGuard Projects Dashboard](screenshots/02-projects.png)

### Project Detail & Endpoints
![APIGuard Project Detail](screenshots/03-project-detail.png)

### Endpoint Detail (Baseline, Consumers, Breaking Changes & History)
![APIGuard Endpoint Detail](screenshots/04-endpoint-detail.png)

### Stale Approval Rejection (`409 Conflict`)
![APIGuard Stale Approval 409](screenshots/05-stale-approval-409.png)

### Mobile Layout (`390×844`)
![APIGuard Mobile Layout](screenshots/06-mobile-project.png)

---

## Known Limitations

- **Array comparison:** `server/src/utils/compareJson.js` only compares the first element (`[0]`) when both arrays are non-empty, so differences in later elements or empty-vs-non-empty arrays are not inspected.
- **Stateless JWT logout:** `POST /api/auth/logout` does not revoke tokens server-side. The client clears the token from `localStorage`, and an already-issued token stays valid until `JWT_EXPIRES_IN` expires.
- **Token storage:** Storing the JWT in `localStorage` is simple to explain and use locally, though `httpOnly` cookies provide stronger protection against XSS.
- **Manual sample payloads:** APIGuard compares pasted JSON samples only. It does not call live API URLs, run scheduled checks, or parse OpenAPI/Swagger specs.
- **Payload size limit:** Requests larger than `MAX_PAYLOAD_SIZE` (`1mb` by default) are rejected with `413 Payload Too Large`.
- **Consumer history snapshots:** Past checks store a snapshot of each affected consumer (`name`, `type`, `matchedFields`), so renaming or deleting a consumer later does not retroactively change history.
- **Auth extras & collaboration:** No password reset, email verification, rate limiting, or team sharing within a project.
- **Frontend tests:** There are no automated React component or browser E2E tests yet (only backend unit/API tests and the Vite production build were run).
- **npm audit notice:** `npm --prefix server install` reported `2 critical severity vulnerabilities` (not auto-fixed with `--force`).

---

## Code0 Usage
