# Roadside Dispatch Board — V1 (Local / $0 Infrastructure)

A temporary, multi-dispatcher roadside dispatch board for a small team working in one office. V1 is designed to run on one Windows computer and be accessed by other computers on the same trusted office network.

## V1 principles

- **No paid services or cloud dependencies.** No Firebase, Google Maps Platform API, Vercel hosting, paid database, paid domain, or subscription is required to develop or run V1.
- **Local network only.** One host computer runs the app. Other dispatchers open it in a browser using the host's private LAN IP address.
- **Human-controlled decisions.** The app recommends; dispatchers make and confirm assignments.
- **Manual traffic verification.** The app creates Google Maps direction links. A dispatcher checks the live route/traffic in the Google Maps website and enters the displayed ETA/distance. V1 must never pretend that it fetched a live Maps ETA automatically.
- **Temporary shift operations.** Calls, the active shift, driver/vehicle assignments, current locations, queues, and completed-call cards are operational data. They remain available during the shift (including a browser refresh or app restart) and are cleared when a dispatcher explicitly ends the shift. Reusable settings, driver templates, and vehicle templates remain.
- **Data minimization.** Do not retain member names, phone numbers, benefit levels, payment details, or other unnecessary member data. Parse and discard them.

## Read these files before asking Codex to build

1. `AGENTS.md` — persistent instructions for Codex.
2. `CODEX_PROJECT_BRIEF.md` — complete V1 functional and technical specification.
3. `SETUP_CHECKLIST.md` — computer, GitHub, and local-network preparation.
4. `CODEX_FIRST_PROMPT.md` — first prompt to paste into Codex.
5. `CODEX_PHASE_PROMPTS.md` — prompts to use sequentially after each stage is reviewed.
6. `DECISIONS.md` — decisions already confirmed; do not reopen them without a concrete technical blocker.

## Local prerequisites

- Windows 10/11 computer to act as the host.
- Node.js LTS, Git, and a code editor.
- A private GitHub repository for source-code backup (GitHub Free is sufficient).
- Host and dispatcher computers connected to the same office Wi-Fi/Ethernet network.
- The host computer remains powered on while the board is in use.

## Install and run locally

From the repository folder, install the project dependencies:

```powershell
npm install
```

Start the development client and local server together:

```powershell
npm run dev
```

Open `http://127.0.0.1:5173` on the host computer. The API and Socket.IO shell run on `127.0.0.1:3000`; the Vite development server proxies those connections. Both bind to loopback in this stage, so other computers cannot connect yet.

Run the checks:

```powershell
npm run lint
npm run typecheck
npm test
```

Build the client and start the production server with one command:

```powershell
npm start
```

This builds the client, compiles the server, and serves both from `http://127.0.0.1:3000`. Set `PORT` in a local `.env` file to change the port. The server requires `HOST=127.0.0.1` and rejects other bind addresses; LAN binding will be implemented and hardened in a later stage.

Settings, driver templates, vehicle templates, the active shift roster, and the current shift call pool are stored in `data/roadside-dispatch.sqlite`. The database creates versioned migrations on first run. Settings and templates remain between shifts, and an active shift and its calls remain after an app restart. Driver and vehicle pairings belong to a shift, not to a driver template.

First-run templates are clearly labeled synthetic examples. The End Shift & Clear Board action currently opens an informational preview only; it does not end a shift or delete records.

## Stage 3 call intake

The AAA paste parser runs entirely in the browser. It reads only allowlisted operational fields and shows an editable preview before a call is accepted. The raw paste stays in browser memory, is never sent to the server, is not logged, and is cleared after a successful add. Member/contact names, phone numbers, benefit levels, payment details, PTA values, timestamps, and contact IDs are not returned by the parser or stored in SQLite. The API also rejects unknown payload fields such as `rawText`.

Calls are saved as unassigned records linked to the active shift. The database schema stores only an internal ID, optional external call ID, source, work/service information, addresses, vehicle description, drivetrain, dispatcher context flags/notes, creation time, and unassigned status. An active shift and its call pool survive a browser refresh or local server restart. A call cannot be added without an active shift, and duplicate external call IDs in one shift are rejected. Stage 3 does not assign calls to drivers.

The call intake has a primary AAA box, a T6-only drop-off box that reads only Street & City, and a context section for COD, emergency, clearance, highway, and operational notes. Review and correct the fields before adding a call. Only synthetic sample data is used in tests and starter templates.

Driver lifecycle, timers, manual location updates, cancellation, completed cards, and call assignment are not part of this stage. The next recommended stage is **Stage 4 — Driver lifecycle, timers, location, cancellation, completed cards**.

LAN hosting and the matching Windows Firewall instructions will be configured in a later stage. Do not enable public access, router port forwarding, or public tunnels.

The source layout is:

```text
src/client/             React dashboard, browser-side call parser, call pool, and shift UI
src/server/db/          SQLite open, schema migrations, and synthetic seed data
src/server/services/    Settings, template, shift, and call-pool operations
src/server/             Express API and Socket.IO state-change shell
src/shared/domain/      Shared TypeScript contracts and pure AAA parser
src/shared/schemas/     Runtime request validation for API payloads
tests/                  Vitest, Supertest, synthetic parser fixtures
```

`better-sqlite3` 13.2.0 is the local SQLite driver. It was verified with an in-memory query under Node.js 24.15.0.

## Local addresses

During development, the dashboard is at `http://127.0.0.1:5173`; the local API and Socket.IO endpoint use `127.0.0.1:3000` behind the Vite proxy. The production command serves the dashboard and server together at `http://127.0.0.1:3000`.

After LAN hosting is configured in a later stage, other office computers will use the host's private IP, for example:

`http://<HOST-LAN-IP>:3000`

Find the host IP using `ipconfig` in Windows Command Prompt. Use a private LAN IPv4 address (commonly `192.168.x.x` or `10.x.x.x`). Do not expose the application to the public internet, configure router port forwarding, or use public tunnels for V1.

## Data files and secrets

- Local database files must be ignored by Git (for example `data/*.sqlite`, `data/*.db`, and related journal/WAL files).
- Never commit `.env`, real operational data, member data, credentials, API keys, or screenshots containing personal data.
- V1 should not require API keys or cloud credentials. `.env.example` documents local configuration only.

## Important limitation

The free V1 does **not** call the Google Maps Routes API. It cannot automatically retrieve road distance, live traffic, or ETA. It opens a Google Maps directions page and relies on a dispatcher to enter the visible estimate. The recommendation engine operates on dispatcher-confirmed route values and clearly marks missing or stale values. This is deliberate to avoid billing and payment-card risk.
