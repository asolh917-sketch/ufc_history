# Guided build and study plan — follow the teacher's PDF in order

Reference book: Jonathan Wexler, *Get Programming with Node.js*. This project has already been created, so **do not run `npm init` again** and do not create a second project folder. The goal of this guide is to help you understand the project in the same order as the book, not to replace the teacher's method with a different framework.

At each checkpoint, open the named files in VS Code, read the indicated lesson, run the project or command, and explain the result in your own words before moving to the next stage.

## Stage 0 — The foundations before the capstone

### Lessons 0–2, pages 3–27: Node.js, setup and running JavaScript

**Read:** what Node.js is, the JavaScript runtime, terminal/REPL basics, and running a `.js` file.

**Inspect:** `package.json`, `main.js`, and `scripts/checkSyntax.js`.

**Do:** from the inner `ufc_history` folder, run:

```bash
node --version
npm --version
node scripts/checkSyntax.js
```

Then run `npm start` and open `http://localhost:3000`. Stop the server with `Ctrl + C` when needed. The project has already been initialized, so do not repeat `npm init` or create another folder.

**Checkpoint:** explain the difference between Node.js (runs JavaScript outside the browser) and the browser (displays the website and runs client-side JavaScript).

### Lesson 3, pages 31–39: Creating modules and using npm

**Read:** CommonJS modules, `require`, `module.exports`, `package.json` and npm.

**Inspect:** `router.js`, `routes/router.js`, `controllers/homeController.js`, and `services/archiveService.js`.

**Do:** find one `require(...)` and one `module.exports` / `exports...` pair. Trace how a controller imports a service.

**Checkpoint:** explain why the application is separated into small modules instead of one giant `main.js` file.

### Lesson 4, pages 40–48: A simple Node.js web server

**Read:** HTTP server, request and response, status code and content type.

**Inspect:** the Express app creation in `main.js`, and compare it with the book's low-level `http.createServer` example.

**Do:** identify where the app listens on `PORT` (default 3000) and where it logs the local URL. Express is used in the later lessons, but the request/response idea stays the same.

**Checkpoint:** explain what a browser request is and what a server response contains.

### Lesson 5, pages 49–58: Handling incoming data and routes

**Read:** request methods, URL paths, request data and route matching.

**Inspect:** `routes/router.js`, `express.urlencoded()` and `express.json()` in `main.js`.

**Do:** compare a GET route such as `/champions` with a POST route such as `/admin/champions`. Note that the POST route is protected and validates the form before saving.

**Checkpoint:** explain GET (read a resource) versus POST (submit/create a resource).

### Lesson 6, pages 59–72: Better routes and serving external files

**Read:** separating routes into a module and serving public assets.

**Inspect:** `routes/router.js`, `public/css/site.css`, `public/js/site.js`, and `app.use(express.static(...))` in `main.js`.

**Do:** open `http://localhost:3000/css/site.css` in the browser to confirm a static CSS file is served by Express.

**Checkpoint:** explain why route definitions and public assets should be separate from view files.

## Stage 1 — Project structure and the first web app

### Lesson 7, pages 73–83: Creating your first web application

**Read:** package initialization, directory structure, `main.js`, `router.js`, views, assets and error routes.

**Inspect these project files:**
- `package.json` — project name, entry point, dependencies and npm scripts.
- `main.js` — application startup.
- `router.js` and `routes/router.js` — route registration.
- `views/` — HTML rendered through EJS templates.
- `public/css/` and `public/js/` — files sent directly to the browser.

**Do:** run `npm run check`, then `npm start`, then visit `http://localhost:3000`. To expand the history from online sources, stop the server and run `npm run archive:refresh`; afterwards run `npm run archive:audit` and read the report before treating the data as complete.

**Checkpoint:** explain the difference between `views` and `public`. The browser receives rendered pages from `views`; the CSS/JavaScript/image assets are served from `public`.

## Stage 2 — Express, routing, MVC and templates

### Lesson 8, pages 87–94: Setting up Express.js

**Read:** installing Express and creating the Express application.

**Inspect:** the Express setup and middleware near the top of `main.js`.

**Do:** identify `express()`, `app.use()`, `express.urlencoded()`, `express.json()` and `express.static()` in the application. Restart with `npm start` after a code change.

**Checkpoint:** explain what Express does for the server and why `express.static()` makes browser assets available.

### Lesson 9, pages 95–105: Routing in Express.js

**Read:** GET/POST routes, middleware and the MVC pattern.

**Inspect:** `routes/router.js` and `controllers/`.

**Trace one request:**
1. Browser requests `/champions`.
2. `routes/router.js` maps the URL to `championsController.index`.
3. The controller asks `services/archiveService.js` for champion data.
4. The controller renders `views/champions/index.ejs`.
5. Express sends the rendered HTML to the browser.

**Checkpoint:** explain the jobs of a route, controller, model and view.

### Lesson 10, pages 106–113: EJS templates and layouts

**Read:** embedding JavaScript data in EJS, passing controller data, reusable layouts and partials.

**Inspect:** `views/layout.ejs`, `views/partials/navigation.ejs`, `views/partials/champion-card.ejs`, and `views/champions/index.ejs`.

**Do:** find `<%= ... %>` output tags and `<% ... %>` logic tags. Find where a page partial is included in the shared layout.

**Checkpoint:** explain why navigation is written once instead of copied into every page.

### Lessons 11–12, pages 114–131: Error handling and Express capstone

**Read:** npm start scripts, 404/500 handling, static assets and rebuilding the capstone with Express.

**Inspect:** `controllers/errorsController.js`, `views/errors/404.ejs`, `views/errors/500.ejs`, and `main.js` route order.

**Do:** visit an unknown route such as `/not-a-real-page`. Confirm a friendly 404 page appears rather than a crashed server.

**Checkpoint:** explain why the 404 handler is registered after normal routes.

## Stage 3 — MongoDB, Mongoose and connected models

### Lesson 13, pages 135–146: Setting up MongoDB

**Read:** database basics, MongoDB documents/collections and connecting the application.

**Inspect:** `config/database.js` and `.env.example`.

**Do:** only after MongoDB is installed and running, make a local `.env` file and set `MONGODB_URI=mongodb://127.0.0.1:27017/ufc_history`. Public browsing does not need MongoDB; the following lessons use MongoDB for persistence and CRUD.

**Checkpoint:** explain why MongoDB data remains after the Node server stops, while data in a plain JavaScript variable does not.

### Lesson 14, pages 147–154: Building models with Mongoose

**Read:** connecting Mongoose, defining schema fields and creating models.

**Inspect:** `models/Champion.js`, `models/Fight.js`, `models/Admin.js` and `models/Message.js`.

**Do:** identify required fields, strings, numbers, dates, enums and indexes. Notice that both `Champion` and `Fight` have a division enum limited to the eight men's categories.

**Checkpoint:** explain the relationship between a Mongoose schema, a model and a MongoDB document.

### Lesson 15, pages 155–166: Connecting controllers and models

**Read:** model queries, controller responsibilities and promises.

**Inspect:** `services/archiveService.js` and the controllers in `controllers/`.

**Do:** trace `Champion.find()` and `Fight.find()` when MongoDB is connected. Compare that with the JSON fallback used when no database is connected.

**Checkpoint:** explain why database reads are asynchronous and why the controllers use `async` / `await`.

### Lesson 16: Database capstone concept

Use the lesson's capstone idea—moving from a static prototype to persistent data—for this archive. Here, the seed script inserts champion and title-fight records rather than newsletter subscribers.

**Inspect:** `scripts/seed.js`.

**Do:** run `npm run seed` after MongoDB is running. Then open MongoDB Compass or the shell and inspect the `champions` and `fights` collections.

**Checkpoint:** confirm that the website still opens after stopping and restarting Node because the records are stored in MongoDB.

## Stage 4 — Validations, associations and CRUD

### Lesson 17, pages 177–192: Improving data models

**Read:** schema validation, model methods and model associations.

**Inspect:** the schema enums and validators in `models/`, plus the association code in `scripts/seed.js` that links a title fight to champion profiles when either fighter is a champion.

**Checkpoint:** explain why a fighter who challenged for a title but never became champion should not automatically receive a champion profile.

### Lessons 18–21, pages 193–247: Create, read, update and delete

**Read:** the user index/create/show/edit/delete pattern from the book.

**Inspect:** `controllers/adminController.js`, `views/admin/`, and the `/admin` routes in `routes/router.js`.

**Do:** after enabling MongoDB and creating an admin account, sign in at `/admin/login`. Add a test champion profile, edit it, add a test title-fight record, and archive the test record. Use accurate historical sources if you add real data.

**Checkpoint:** explain the four CRUD operations and why deletion is a soft archive in this project rather than a permanent erase.

## Stage 5 — Sessions, password security and authentication

### Lessons 22–25, pages 251–296: Sessions, flash messages and Passport

**Read:** sessions, cookies, flash messages, password hashing and Passport authentication.

**Inspect:** `main.js`, `controllers/authController.js`, `controllers/fanAuthController.js`, `models/Admin.js`, `models/User.js`, `middleware/requireAdmin.js` and the `views/auth/` templates.

**Do:** create the first administrator with `npm run admin:create`; sign in at `/admin/login`. Then create a separate fan account at `/register`, sign in at `/login`, and edit its display name/email at `/account`. Fan credentials and administrator credentials are stored in separate MongoDB collections and use Passport Local Mongoose password hashing.

**Checkpoint:** explain why administrator and fan sessions use separate account types, why passwords are not stored in plain text, and why fans cannot open administrator routes.

## Stage 6 — Namespaced API and API security

### Lessons 26–29, pages 299–347: Building and securing an API

**Read:** route namespaces, JSON responses, AJAX requests, API tokens and JWT concepts.

**Inspect:** `/api` routes in `routes/router.js`, `controllers/apiController.js`, `middleware/apiToken.js` and `middleware/validateApiInput.js`.

**Do:** visit `/api/champions`, `/api/fights?year=2026` and `/api/divisions`. Open `/compare`, select two profiles and submit; `public/js/compare-api.js` uses browser `fetch()` to call the read API and refresh the comparison counts without reloading the page. For protected write routes, use a REST client with the `X-API-Token` header from `.env`; never put the token in browser JavaScript or publish it.

**Checkpoint:** explain the difference between a web page rendered as HTML and API data returned as JSON, and explain why write access needs a token.

## Stage 7 — Real-time features

### Lessons 30–33, pages 351–388: Socket.IO chat

**Read:** sockets, event listeners, saving messages and notifications.

**Inspect:** Socket.IO setup in `main.js`, `models/Message.js`, `controllers/chatController.js`, and `public/js/chat.js` / `chat-notifications.js`.

**Do:** sign in with two active fan accounts in separate browser windows and open `/community`. Join the same room, send a message, switch to another room, and confirm history stays separated by room. Then sign in as an administrator and verify that the administrator can also enter the fan community, manage members at `/admin/users`, and open the separate private `/chat` archive lounge.

**Checkpoint:** explain the difference between a normal request/response and a persistent socket connection; how Socket.IO rooms isolate conversations; how MongoDB stores sender, room, content and timestamp; and why only active fan accounts may join the public community while the archive lounge remains administrator-only.

## Stage 8 — Seed data, deployment, linting and tests

### Lessons 34–37, pages 391–427: Production and deployment

**Read:** deployment configuration, seed data, linting, debugging and testing.

**Inspect:** `.env.example`, `scripts/seed.js`, `scripts/checkSyntax.js`, `.eslintrc.json`, `test/` and `package.json`.

**Do:**

```bash
npm run check
npm test
npm run lint
```

Only after those checks pass should you deploy the project. Set `NODE_ENV=production`, `MONGODB_URI`, a long random `SESSION_SECRET`, `COOKIE_SECRET` and `API_TOKEN` as hosting-environment secrets. Never upload `.env` to the public repository.

**Checkpoint:** explain why tests should be rerun after changing a controller, model or route, and why a production app needs secure environment variables and persistent database storage.

---

## Important source boundary

The book is the source for the Node.js programming method and lesson order. It does not contain UFC champion history. UFC historical records are project data that must be checked against official event results and UFCStats; the historical lineage table is used for discovery only. Keep `dataStatus` visible and do not change a record to `verified` unless the result detail has been checked.


## Data and portrait refresh checklist (after the matching lessons)

Once the Node/Express/Mongoose structure makes sense, the archive data can be refreshed as a separate data-maintenance exercise:

```bash
npm run archive:refresh
npm run portraits:download
npm run archive:audit
npm run portraits:credits
```

The history refresh needs internet access and may take multiple runs if a source rate-limits or changes its HTML. It uses a secondary title-lineage source to discover candidate rows and UFCStats to enrich fight details; it does **not** magically certify every historical entry. The audit is the checklist of missing dates, title labels, method/round/time, source links, profile fields and portraits. Keep partial or unclassified entries labelled until checked.

## What is created for you, and what you still practise

The website code and project folders are already supplied so you do not have to type hundreds of lines before seeing the result. To learn the teacher's method, inspect the files and complete the checkpoints in order. You can launch the public site before completing the study guide. Database tasks require MongoDB; deployment requires your own hosting account, database and secrets.
