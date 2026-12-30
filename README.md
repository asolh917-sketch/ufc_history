# The Title Archive — Men's UFC Champions History

An independent educational archive project about **men's UFC divisional championship history**. It records undisputed, interim and vacant-title bouts across the eight men's divisions. Ordinary non-title bouts, women's divisions and BMF-only contests are intentionally excluded.

This project is built around the architecture and lesson sequence in Jonathan Wexler's *Get Programming with Node.js*. It uses Node.js, Express, MVC controllers, EJS views/layouts, MongoDB/Mongoose, CRUD, sessions, Passport, a namespaced JSON API, Socket.IO, seed scripts and tests.

## What the website contains

- Overview page with current men's divisional champions and recent title-bout records.
- Champion directory and division-specific champion pages.
- Individual champion profiles with reign history, recorded title-bout appearances, biography, physical statistics and portrait attribution where available.
- All eight men's divisions: Heavyweight, Light Heavyweight, Middleweight, Welterweight, Lightweight, Featherweight, Bantamweight and Flyweight.
- Title-fight directory with search, year, division and title-type filters.
- Individual bout pages with result, method, round, time, title type, status and source links.
- Year-by-year timeline, statistics dashboard and champion comparison page.
- Responsive dark archive interface with local portraits when downloaded and a browser fallback for portraits not stored locally.
- Protected admin control room to create, edit and archive champion profiles and title-fight records.
- Token-protected API write routes and public read-only API routes.
- Optional private Socket.IO lounge for signed-in archive administrators.
- JSON preview data so public pages can run without MongoDB.

## Important: starter data vs. full history

The ZIP includes a **starter archive** with:

- 109 division-specific champion profile entries, representing 99 distinct fighter names.
- 83 starter title-fight records, including 12 verified men's divisional title bouts from 2026 through November 14, 2026.
- Four supplemental edge-case records for a vacant-title draw, a no-contest and historical reign/title-status corrections.

The starter JSON is not advertised as every UFC title fight. The online importers are intended to expand the historical lineage on your Windows computer; even after import, inspect the audit and verify records with official UFC results and UFCStats rather than assuming every possible record was found. This is deliberate: this build environment cannot reach the external data sources to run a full scrape, and missing historical results must not be invented.

**After extracting the project, run this command from the project folder while connected to the internet:**

```bash
npm run archive:refresh
```

The refresh process:

1. Applies the manually checked supplemental fight records.
2. Discovers men's divisional title wins, title defences, interim bouts and reign promotions from the eight championship-history tables.
3. Enriches title bouts with UFCStats fight-detail pages where a title marker is identified.
4. Enriches champion biographies from Wikipedia summaries and physical stats / UFC records from UFCStats fighter pages when those profile pages are available.
5. Preserves records that cannot be fully enriched, marking them `partial` or `needs-review` rather than fabricating a method, round, time or scorecard.

The lineage discovery table is a **secondary source**. Use UFC official event/result pages and UFCStats to verify individual bout details before treating a partial entry as final. The importer saves resumable progress files under `data/`, so a blocked or interrupted source can be retried by running the command again.

## Fighter portraits and licensing

Portraits are not bundled from random image search results. The project includes:

- Eight starter portrait links using UFC-hosted athlete/editorial imagery.
- A lazy browser fallback that queries Wikipedia page images for profiles without a stored portrait.
- A local downloader that searches Wikimedia Commons for an exact-name image, accepts only a reusable public-domain / CC BY / CC BY-SA / CC0 licence, downloads the image into `public/images/fighters/`, and records author, licence and source page in `public/images/fighters/manifest.json`.

Run:

```bash
npm run portraits:download
```

Not every champion is guaranteed to have a suitable freely licensed Commons portrait. The downloader intentionally skips ambiguous or non-reusable images rather than assigning the wrong fighter or ignoring copyright terms. The page-image fallback may still display an externally hosted Wikipedia thumbnail whose licence has not been independently reviewed; it is a display convenience, not a redistribution licence. Profiles without a portrait keep a designed initials fallback. Check [`docs/IMAGE_CREDITS.md`](docs/IMAGE_CREDITS.md) and the generated manifest before publishing.

## Technology and directory structure

```text
ufc_history/
├── main.js                         # Express setup, middleware, session, Passport, Socket.IO
├── router.js                       # Root router bridge
├── package.json                    # Packages and npm scripts
├── .env.example                    # Environment variable template
├── config/database.js              # Mongoose connection
├── controllers/                    # MVC request handlers
├── middleware/                     # Admin/fan guards, CSRF, API token and validation
├── models/                         # Champion, Fight, Admin, User and Message schemas
├── routes/router.js                # Public, admin and API routes
├── services/archiveService.js      # MongoDB + JSON fallback data service
├── data/
│   ├── champions.json              # Starter champion profiles
│   ├── fights.json                 # Starter title fights
│   └── supplemental-fights.json    # Manually checked additional records
├── scripts/
│   ├── seed.js                     # Mongoose seed/import script
│   ├── importArchive.js            # Full historical refresh orchestrator
│   ├── importWikipediaHistory.js   # Men’s lineage discovery
│   ├── importUfcStatsTitleFights.js# Detailed bout enrichment
│   ├── importFighterProfiles.js    # Fighter bio/physical stats enrichment
│   ├── downloadPortraits.js        # Licensed Commons portrait download
│   └── createAdmin.js              # Create first admin account
├── test/                           # Mocha/Chai tests
├── views/                          # EJS pages and shared partials
├── public/css/site.css             # Website styling
└── public/js/                      # Browser interactions and portrait loader
```

## Run the public website (MongoDB not required)

1. Extract the ZIP.
2. In VS Code, open the **inner `ufc_history` folder** — the folder containing `package.json` and `main.js`.
3. Open the integrated terminal in that folder.
4. Install dependencies and start the website:

```bash
npm install
npm start
```

5. Open:

```text
http://localhost:3000
```

The public pages use the checked-in JSON data when MongoDB is not connected. Historical import and portrait download need an internet connection.

## Recommended first-time setup (full local archive)

Run the commands in this order from the `ufc_history` folder:

```bash
npm install
npm run archive:refresh
npm run portraits:download
npm run archive:audit
npm run portraits:credits
npm start
```

This updates the JSON archive and local portrait assets before the website starts. `npm run archive:refresh` can take a while because it checks many event and fighter pages and deliberately pauses between requests. It writes progress to `data/` so you can repeat it if a remote site blocks some pages. The importer is a discovery/enrichment pipeline, not a guarantee of a perfectly complete database: `npm run archive:audit` reports what still needs manual checking. Keep `partial`, `needs-review` and `unclassified` labels until the sources are checked.

## Enable MongoDB, admin CRUD and the private lounge

1. Start MongoDB locally.
2. Copy `.env.example` to `.env` (Windows Command Prompt):

```bat
copy .env.example .env
```

3. Set `MONGODB_URI`, `SESSION_SECRET`, `COOKIE_SECRET` and `API_TOKEN` in `.env`. Use unique random secrets of at least 32 characters for sessions/cookies and a long random API token. Never publish `.env` or commit it to Git.
4. Load the current JSON archive into MongoDB:

```bash
npm run seed
```

If you just refreshed the JSON files and want MongoDB to match them, use:

```bash
npm run seed -- --refresh
```

`--refresh` updates matching records from the JSON archive and can overwrite administrator edits. The default `npm run seed` preserves existing records. The more destructive `--replace` option clears both collections first and should only be used intentionally.

5. Create the first administrator (the script asks for a username and a password of at least 10 characters):

```bash
npm run admin:create
```

6. Start the website and open `/admin/login`.

The admin pages support create, read, update and soft-delete/archive operations for champions and title-fight records. There is no public sign-up form. The private `/chat` lounge requires a signed-in admin and MongoDB.

## Pages and API

| Page | Local route |
|---|---|
| Overview | `/` |
| Champions | `/champions` |
| Divisions | `/divisions` |
| Title fights | `/fights` |
| Timeline | `/timeline` |
| Statistics | `/statistics` |
| Champion comparison | `/compare` |
| Fan registration | `/register` |
| Fan sign-in | `/login` |
| Fan account | `/account` |
| Admin fan management | `/admin/users` |
| Admin sign-in | `/admin/login` |

Public read API:

| Endpoint | Purpose |
|---|---|
| `GET /api/champions` | Champion profiles; filters include `q`, `division`, `current` |
| `GET /api/fights` | Title bouts; filters include `q`, `division`, `type`, `year` |
| `GET /api/divisions` | Eight men's division summaries |
| `GET /api/statistics` | Archive summary and coverage statistics |

Write API routes require a valid `X-API-Token` header, request validation and MongoDB. The token must be set in `.env` and must never be exposed in browser-side code.

## Quality checks and archive audit

```bash
npm run check
npm test
npm run lint
npm run archive:audit
npm run portraits:credits
```

- `check` runs Node's syntax checker across project JavaScript files.
- `test` runs Mocha/Chai data-rule, importer and web-route tests.
- `lint` runs ESLint against application and test JavaScript.

## Teacher's book: learn it in sequence

Read [`docs/TEACHER_STEP_BY_STEP.md`](docs/TEACHER_STEP_BY_STEP.md) as the practical course plan, and [`docs/TEACHER_ALIGNMENT.md`](docs/TEACHER_ALIGNMENT.md) for the full file-to-lesson mapping. The build follows the book's progression: Lessons 0–6 foundations, Lesson 7 structure, Lessons 8–12 Express/MVC/EJS, Lessons 13–17 MongoDB/Mongoose/models, Lessons 18–21 CRUD, Lessons 22–25 sessions and Passport, Lessons 26–29 API, Lessons 30–33 Socket.IO, and Lessons 34–37 deployment, seed data, linting and tests.

The book teaches the Node.js architecture and coding patterns; it does not supply UFC history facts. The archive records and external references are separate project data.

## Data sources and project status

- [UFC athlete/titleholders page](https://www.ufc.com/athletes?redirect=no) and [UFC rankings](https://www.ufc.com/rankings) — official current titleholder check.
- [UFC official event and results pages](https://www.ufc.com/events) — official results, title labels, methods, rounds and scorecards.
- [UFCStats completed events](http://ufcstats.com/statistics/events/completed?page=all) — fight details, athlete profile pages and statistical fields.
- [List of UFC champions](https://en.wikipedia.org/wiki/List_of_UFC_champions) — secondary discovery index for historical divisional lineages; cross-check individual records before academic publication.

See [`docs/DATA_AUDIT_2026.md`](docs/DATA_AUDIT_2026.md) for the verified 2026 starter rows and [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md) for the source-quality rules. This is an independent educational project and is not affiliated with or endorsed by UFC. UFC, event names, fighter names, logos and photographs remain subject to their respective rights holders.
