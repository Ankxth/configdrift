# ConfigDrift: project context

## Purpose
ConfigDrift finds configuration drift: settings that exist in one environment (dev) but are missing in another (prod). The user drops in `.env` files, the browser reads only the key names, and the app shows which keys are missing where. Secret values never leave the browser and are never stored.

## Current state (steps 1 and 2 are done)
- `server/`: Express 5, Mongoose 9, cors, dotenv. ES modules (`"type": "module"`), so imports need the `.js` extension.
- `server/src/index.js`: starts Express on PORT (4000) after the database connects. Has `GET /api/health`.
- `server/src/config/db.js`: `connectDB()` connects Mongoose to Atlas using `MONGODB_URI` from `server/.env`.
- `client/`: Vite + React (plain JavaScript, not TypeScript). `App.jsx` calls `http://localhost:4000/api/health` and shows the message.
- Ports: client 5173, server 4000. Database: MongoDB Atlas, database name `configdrift`.
- `server/.env` holds the real connection string. Never open, print, edit or commit it.

## Working rules
1. Build one step at a time, in the order below. After each step, stop, explain what was added in a few plain lines, and wait for the user to run and check it.
2. Before writing code for a step, give a short plan (about 5 lines).
3. No new dependencies without asking first. Allowed when needed: `zod` (server validation), `supertest` (API tests), `vitest` (client tests). Server tests use Node's built-in test runner (`node --test`).
4. Code comments: short, plain and human. One line at most, only where the reason is not obvious. No emojis, no chatty or decorative comments.
5. Keep files small and single-purpose. Match the existing style (single quotes, semicolons, 2-space indent).
6. The user is learning MERN and must be able to explain every file. Prefer simple, readable code over clever code.
7. Never store, log or send secret values from `.env` files. Only key names.

## Data model (MongoDB, via Mongoose)
**Project**: `name` (string, required, 2 to 60 chars, trimmed), `description` (string, optional, max 300), timestamps.

**Snapshot**: `project` (ObjectId ref to Project, required), `environment` (string, required, trimmed, lowercase, 1 to 30 chars), `keys` (array of strings), timestamps. Index on `project`, `environment`, `createdAt` (descending).

The current state of an environment is its newest snapshot. Older snapshots are the history.

## API
All routes are under `/api`. JSON in, JSON out. Errors use one format: `{ "error": { "message": "...", "details": [...] } }` (`details` optional).

| Method and path | Purpose | Success |
|---|---|---|
| `POST /projects` | Create a project | 201, the project |
| `GET /projects` | List projects, newest first | 200, array |
| `GET /projects/:id` | One project | 200, the project |
| `DELETE /projects/:id` | Delete a project and its snapshots | 204 |
| `POST /projects/:id/snapshots` | Save key names for an environment. Body: `{ environment, keys }` | 201, the snapshot |
| `GET /projects/:id/snapshots` | History, newest first. Optional `?environment=prod` | 200, array |
| `GET /projects/:id/compare` | Compare the newest snapshot of every environment | 200, see below |
| `GET /projects/:id/check?base=dev&target=prod` | Pass or fail for one pair | 200, see below |

Compare response:
```json
{
  "environments": ["dev", "prod"],
  "keys": [{ "name": "REDIS_URL", "presentIn": ["dev"], "missingIn": ["prod"] }],
  "summary": { "totalKeys": 14, "keysWithDrift": 1 }
}
```
In the compare response, `keys` lists every key, including keys present in all environments (their `missingIn` is an empty list). `totalKeys` is the number of keys listed. The example above is shortened.

Check response:
```json
{ "base": "dev", "target": "prod", "pass": false, "missingInTarget": ["REDIS_URL"], "extraInTarget": [] }
```
`pass` is true when `missingInTarget` is empty. Return 404 if the project or either environment has no snapshot, and 400 for missing query params.

## Validation and errors
- Invalid ObjectId: 400. Project not found: 404. Unknown route: 404 in the same error format.
- Key names must match `^[A-Za-z_][A-Za-z0-9_]*$`, be at most 100 characters, and be unique. A snapshot has at least 1 and at most 500 keys (an empty list is rejected with 400, because an empty snapshot is most likely a mistake and would make every key look missing).
- A central Express error handler turns validation errors, bad ids and unexpected failures into the error format. Unexpected errors return 500 with a generic message and log the real one on the server.
- Compare logic lives in `server/src/services/compare.js` as pure functions (no database access), so they are easy to test.

## Client behaviour
- `client/src/utils/parseEnv.js`: takes the text of a `.env` file and returns `{ keys, duplicates, invalidLines }`.
  - Skip blank lines and lines starting with `#`. Remove a leading `export `.
  - The key is the text before the first `=`. Never keep or return anything after it.
  - `invalidLines` holds line numbers only, never line text (it could contain a secret).
  - `duplicates` holds repeated key names.
- Before saving, show a preview: "N key names will be saved. Values are discarded."
- Screens: (1) Projects list with create and delete. (2) Project page with upload per environment, the comparison table, and the snapshot history.
- Show loading, empty and error states. Read the API base URL from a Vite env variable (`VITE_API_URL`, default `http://localhost:4000`).

## Folder layout
```
server/src/
  config/db.js
  models/Project.js, Snapshot.js
  routes/projects.js
  controllers/projectController.js, snapshotController.js
  services/compare.js
  middleware/errorHandler.js, notFound.js
  app.js            (builds the Express app, no listen)
  index.js          (connects the database and listens)
server/test/        (compare tests, API tests)
client/src/
  api/client.js
  utils/parseEnv.js
  pages/ProjectsPage.jsx, ProjectPage.jsx
  components/        (small pieces such as EnvUpload, CompareTable, SnapshotHistory)
```
Splitting `app.js` from `index.js` is so tests can import the app without starting a server.

## Build steps (stop after each one)
3. Server: split `app.js` and `index.js`, add the error handler and not-found handler, add the Project model and the project routes (create, list, get, delete). Delete removes only the project for now, because the Snapshot model does not exist yet.
4. Server: Snapshot model and snapshot routes, with validation. Update project delete so it also removes that project's snapshots.
5. Server: `compare.js` pure functions, the compare and check routes, and tests for the compare logic.
6. Client: `parseEnv.js` with tests.
7. Client: API helper and the Projects page.
8. Client: Project page with upload, preview, snapshot saving, comparison table and history.
9. Server API tests (create, snapshot, compare, error cases). Fix bugs found.
10. README (architecture, setup, run, screenshots, known limitations, Code0 section from `DEV_LOG.md`).

## Out of scope
Login and users, editing snapshots, storing values, a drift timeline (only if time remains), deployment (only if time remains).

## Known limitations to document
No authentication, so anyone with the URL can see all projects. Database access on Atlas is open to all IPs for development.
Mongoose converts numbers and booleans to text for string fields, so `"name": 12345` is saved as `"12345"`. Strict type checks would need `zod`.
Project names are not unique. Projects are identified by their id, so two projects can share a name.
Keys with dots or dashes (for example `my-key`) are not accepted, because the key pattern only allows letters, digits and underscores.
