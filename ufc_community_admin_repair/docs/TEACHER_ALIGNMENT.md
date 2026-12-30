# Teacher-PDF alignment — *Get Programming with Node.js*

Reference: Jonathan Wexler, *Get Programming with Node.js* (Manning). This project adapts the book's lesson order and architecture to a men's UFC divisional championship archive. The book is used for the **programming method**, not for UFC historical facts.

## Complete lesson map

| Book lesson(s) | What the teacher teaches | Project implementation |
|---|---|---|
| 0–2 | What Node.js is, configure tools, run JavaScript files | Node runtime, `main.js`, npm scripts, `scripts/checkSyntax.js` |
| 3 | Node modules, npm and `package.json` | CommonJS modules, dependency manifest, `require` / `module.exports` |
| 4–6 | HTTP server, incoming request data, routes, views and static assets | `main.js`, `router.js`, `views/`, `public/`; Express replaces the hand-built server in later lessons |
| 7 | First multipage capstone; organize `main.js`, `router.js`, `views`, `public` | Project root, `main.js`, `router.js`, `routes/router.js`, `views/`, `public/` |
| 8 | Install/configure Express | Express app and middleware in `main.js` |
| 9 | Express routing, middleware and MVC | `routes/router.js` maps URLs to `controllers/`; controllers call models/services |
| 10 | EJS templates, controller locals, reusable layouts and partials | `views/layout.ejs`, `views/partials/`, and page templates |
| 11 | npm start script, errors and static files | `package.json`, `controllers/errorsController.js`, final 404/500 middleware and `express.static()` |
| 12 | Express capstone | The complete multipage archive is the adapted Express capstone |
| 13 | MongoDB database, collections, documents and connection | `config/database.js`, `.env`, `Champion` and `Fight` collections |
| 14 | Mongoose, schemas, models and data access | `models/Champion.js`, `Fight.js`, `Admin.js`, `User.js`, `Message.js` |
| 15 | Connect controllers to models; promises and query results | `services/archiveService.js`, async controllers, `await` / promises |
| 16 | Database capstone and persistent records | `scripts/seed.js` inserts champion and championship-bout data |
| 17 | Schema validation, methods and model associations | Mongoose validators/enums/indexes and fight-to-champion references in seed logic |
| 18 | Model/controller CRUD and index pages | Admin champion/fight pages and `/admin/users` fan-management list |
| 19 | Create and read operations | Protected archive CRUD and public fan registration at `/register` |
| 20 | Update and delete operations | PUT/DELETE admin routes; fan deletion is a soft deactivation and can be restored |
| 21 | CRUD capstone | Protected archive control room combines the champion and fight workflows |
| 22 | Sessions, cookies and flash messages | `express-session`, `cookie-parser`, `connect-flash`, `main.js`, EJS layout |
| 23 | Login form and password hashing | Separate admin and fan sign-in forms use Passport Local Mongoose hashing |
| 24 | Passport authentication and login state | `models/Admin.js`, `models/User.js`, `controllers/fanAuthController.js`, `middleware/requireAdmin.js` |
| 25 | Authentication capstone | Separate admin and fan login states; fan profile and admin-only member management |
| 26 | API namespaces and JSON responses | Public `/api/champions`, `/api/fights`, `/api/divisions`, `/api/statistics` |
| 27 | Client-side API consumption | `public/js/compare-api.js` fetches champion and fight JSON from `/api` and refreshes comparison statistics without a full-page reload |
| 28 | API security and tokens | `middleware/apiToken.js`, `X-API-Token`-protected write routes |
| 29 | API capstone | CRUD API handlers in `controllers/apiController.js` |
| 30 | Socket.IO setup and event communication | Socket.IO server setup in `main.js` and browser client script |
| 31 | Persist chat messages | `models/Message.js` and chat controller/server event handling |
| 32 | Chat notifications | `public/js/chat-notifications.js` |
| 33 | Chat capstone | Multi-room fan community at `/community` plus separate administrator-only archive lounge at `/chat` |
| 34 | Production configuration and deployment | Environment-based port/database/secrets; hosting guide is provided but the app is not deployed for you |
| 35 | Seed data, linting and debugging | `scripts/seed.js`, `npm run archive:refresh`, `npm run lint`, Node debugger guidance |
| 36 | Assertion tests, Mocha/Chai, HTTP/controller tests | `test/`, Mocha, Chai, Chai HTTP, `npm test` |
| 37 | Deployment capstone | Production checklist and environment configuration; deployment still requires your own hosting account and secrets |

## How the app follows the book's architecture

```text
Browser request
  ↓
main.js — Express app and middleware
  ↓
routes/router.js — URL + HTTP method
  ↓
controllers/ — request logic
  ↓
services/archiveService.js — data access
  ↓
Mongoose models → MongoDB
       OR
JSON starter archive in data/
  ↓
EJS view + shared layout/partials
  ↓
HTML response; public/ serves CSS, JS and images
```

## Deliberate adaptations

1. **Public archive, private editing:** anyone can browse historical records, but only an administrator can create, edit or archive data.
2. **Sessions and authentication:** lessons 22–25 are applied to both archive administrators and fan members using separate Mongoose models and named Passport strategies. Fan accounts cannot gain administrator privileges.
3. **API security:** GET routes are public; write routes require an API token and server-side validation. The compare page demonstrates an AJAX GET request against the read API.
4. **Chat:** lessons 30–33 are represented by persistent Socket.IO rooms for active fan accounts at `/community`, with sender names and room-specific MongoDB history. Administrators can join the community and retain a separate private lounge at `/chat`.
5. **JSON preview:** public browsing can use the checked-in JSON data when MongoDB is not configured. This is a learning convenience, not a substitute for the database lessons.
6. **Modern deployment:** the book's deployment concepts remain relevant, but the project does not hard-code a hosting provider or claim to be deployed. You supply the hosting account, database URL and secrets.

## Evidence and limitations

- The code and guide use the teacher's lesson names, order, vocabulary and concepts. See `docs/TEACHER_STEP_BY_STEP.md` for the actual checkpoints.
- A syntax scan can be run with `npm run check`; the full Mocha/Chai suite with `npm test`; and ESLint with `npm run lint` after dependencies are installed.
- The archive is not historically complete merely because the app runs. Use `npm run archive:refresh` and `npm run archive:audit`; see `docs/DATA_SOURCES.md` and `docs/DATA_AUDIT_2026.md`.
- The project has not been deployed. Do not commit `.env` or expose admin credentials/API tokens.
