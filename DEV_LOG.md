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

## Entry 3: [short title]
- **Date/time:**
- **Task:**
- **What I asked Code0:**
- **What Code0 suggested or explained:**
- **What I verified myself:**
- **Issues or changes I made:**
- **Outcome:**
- **Screenshot:**
