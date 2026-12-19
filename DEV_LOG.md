# Development Log: Code0 Usage

This log records how I used the Code0 VS Code extension while building ConfigDrift.

## Entry 1: Understanding the starter project
- **Date/time:** 19 Dec 2026, evening
- **Task:** Understand what each file in the starter project does before building on it.
- **What I asked Code0:** To inspect the repo and explain what each file is responsible for and what it does right now.
- **What Code0 suggested or explained:** A file-by-file explanation of the Express server (`index.js`, `config/db.js`) and the React client (`App.jsx`, `main.jsx`, config files). It pointed out that there are no models yet, the database connection was not committed, the client has a hardcoded `localhost:4000` address, and some Vite template files are unused.
- **What I verified myself:** [fill in: what you checked against the real files, for example that the health check message in App.jsx matches the server response]
- **Issues or changes I made:** [fill in, or write "none"]
- **Outcome:** I could explain how the page, the Express server and MongoDB connect in the project.
- **Screenshot:** screenshots/code0-entry-1.png (to add)

## Entry 2: Planning Step 3 (Project model and routes) and checking one of Code0's claims
- **Date/time:** 19 Dec 2026, evening
- **Task:** Plan the app/startup split, central error handling, and the Project model and routes before writing any code.
- **What I asked Code0:** To read PROJECT_CONTEXT.md, inspect the server files and give an implementation plan only: files and their jobs, request flow, error handling, ObjectId and missing-project handling, validation and testing. No code, no new dependencies, and no access to `server/.env`.
- **What Code0 suggested or explained:** A plan with seven files (`app.js`, `index.js`, Project model, routes, controller, `notFound` and `errorHandler` middleware), one JSON error format, 400 for a bad id and 404 for a missing project. It said it would check ids with `mongoose.isObjectIdOrHexString` and avoid `isValidObjectId` because that function "accepts any number".
- **What I verified myself:** I compared the plan with PROJECT_CONTEXT.md. I also tested the `isValidObjectId` claim in my own project (Mongoose 9.13.6) with:
  `node -e "import('mongoose').then(({default:m})=>console.log(m.isValidObjectId(12), m.isObjectIdOrHexString(12)))"`
  Output: `false false`. (I reviewed the plan with a separate AI assistant, Claude, which suggested running this check. I ran it myself.)
- **Issues or changes I made:** Code0's reason was wrong for this Mongoose version, because `isValidObjectId(12)` returns false. Its choice of `isObjectIdOrHexString` is still fine, since it only accepts a real 24-character id. I accepted two trade-offs from the plan: Mongoose saves `"name": 12345` as `"12345"`, and project names are allowed to repeat. Both are listed as known limitations.
- **Outcome:** Plan approved for implementation.
- **Screenshot:** screenshots/code0-entry-2.png (to add)

## Entry 3: Building Step 3 (Project model, routes and central error handling)
- **Date/time:** 19 Dec 2026, evening
- **Task:** Implement the approved Step 3 plan: split `app.js` from `index.js`, add error handling, the Project model and the project routes.
- **What I asked Code0:** To implement only the approved plan, one task at a time, with syntax and import checks, without touching `server/.env` or adding dependencies.
- **What Code0 suggested or explained:** It wrote `app.js`, `index.js`, `models/Project.js`, `routes/projects.js`, `controllers/projectController.js`, `middleware/notFound.js` and `middleware/errorHandler.js`. It also asked its PR reviewer and security reviewer to read the code.
- **What I verified myself:** I ran the requests against my Atlas database with curl: create (201, name trimmed from `"  My Shop API  "`), list, get by id (200), a valid but unused id (404 "Project not found"), delete (204) and delete again (404). I also read each file against PROJECT_CONTEXT.md. Claude separately sent bad-input requests to the app without a database (bad id 400, missing or too short or too long name 400, description over 300 characters 400, broken JSON 400, body over 100 KB 413, unknown route 404), and all returned the expected status and error format.
- **Issues or changes I made:** Code0 reported "verification did not pass" twice and did not commit. The first was because the plan checked `Project.js` before that file was created in the second task. The second was a quoting problem running `node -e` through PowerShell, and the same check passed when re-run. I committed the work myself and added `.code0/` to `.gitignore`.
- **Outcome:** Step 3 works and is pushed to GitHub.
- **Screenshot:** screenshots/code0-entry-3.png (to add)

## Entry 4: Step 4 (Snapshot model, snapshot routes, project delete cleanup)
- **Date/time:** 19 Dec 2026, evening
- **Task:** Save and list snapshots (the key names of one environment) for a project, and make deleting a project also delete its snapshots.
- **What I asked Code0:** To read PROJECT_CONTEXT.md and give a plan first, covering the project check, input validation, the `?environment=` filter, the index, deletion order and manual tests. After I approved the plan, I asked it to implement it, with no new dependencies and no access to `server/.env`.
- **What Code0 suggested or explained:** The plan used hand-written validation instead of zod, and deleted snapshots before the project. I asked for two changes: an empty `keys` list returns 400, and each key is limited to 100 characters (an empty snapshot would make every key look missing; the limit keeps the request size bounded). I took both changes from a review of the plan with Claude. Code0 updated the plan and then built `models/Snapshot.js`, `controllers/snapshotController.js`, and changes to `routes/projects.js` and `controllers/projectController.js`.
- **What I verified myself:** I ran curl tests against my Atlas database. Saving "Prod" with spaces stored it as `prod` (201), and saving `dev` also worked (201). Listing returned the newest first (dev), and `?environment=PROD` returned only prod. An unknown environment returned `[]`. I also got the expected 400 or 404 for: an empty filter, a bad id, an unused project id, no body, a blank environment, keys sent as a string, an empty keys list, a key like `A=1` (the message named the position, `keys[0]`, and did not repeat the text) and a duplicate key. After deleting the project (204), listing its snapshots returned 404.
- **Issues or changes I made:** My first test run used a placeholder instead of the real project id, so the server correctly answered 400 "Invalid project id". I re-ran the tests with the real id from the create response.
- **Outcome:** Step 4 works and is pushed to GitHub.
- **Screenshot:** screenshots/code0-entry-4.png (to add)

## Entry 5: Step 5 (compare logic, compare route, check route, tests)
- **Date/time:** 19 Dec 2026, evening
- **Task:** Read the newest snapshot of each environment and report which keys are missing where, with a route for the full comparison and a route that gives a pass or fail for one pair of environments.
- **What I asked Code0:** To read PROJECT_CONTEXT.md and give a plan first, covering the compare functions, how the newest snapshot per environment is fetched, the response shapes, edge cases, error cases, tests and manual curl tests. After I approved the plan, I asked it to implement it with no new dependencies.
- **What Code0 suggested or explained:** The compare logic goes in pure functions (`services/compare.js`) that never touch the database, so they can be tested without MongoDB. Newest snapshots come from one MongoDB aggregation for compare and two `findOne` queries for check, both using the existing index. It asked whether the compare result should list every key or only drifted ones. I answered "every key" (after reviewing the plan with Claude), because the comparison table in the client needs all of them. It then built `compare.js`, `compareController.js`, `compare.test.js`, the two routes, and changed `snapshotController.js` to share two helpers.
- **What I verified myself:** I ran curl tests against my Atlas database. Compare with no snapshots returned empty lists (200). With dev and prod snapshots it showed `REDIS_URL` missing in prod with `keysWithDrift: 1`. Check dev to prod returned `pass: false`, and check PROD to Dev (different case) returned `pass: true` with `REDIS_URL` as an extra key. Missing, empty, repeated or same-environment parameters returned 400, an environment with no snapshot returned 404, and a bad or unused project id returned 400 or 404. I also re-ran three Step 4 error cases to confirm the earlier messages did not change. Claude ran the automated tests during review: 13 of 13 passed.
- **Issues or changes I made:** None to Code0's code. My helper command to read the project id failed in Git Bash on Windows (a shell problem with piped input), so I used `grep` and `cut` instead.
- **Outcome:** Step 5 works. The core comparison feature is done on the server.
- **Screenshot:** screenshots/code0-entry-5.png (to add)

## Entry 6: [short title]
- **Date/time:**
- **Task:**
- **What I asked Code0:**
- **What Code0 suggested or explained:**
- **What I verified myself:**
- **Issues or changes I made:**
- **Outcome:**
- **Screenshot:**
