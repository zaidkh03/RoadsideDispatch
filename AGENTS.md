# AGENTS.md — Codex Instructions

You are building **Roadside Dispatch Board V1**, a $0-cost local-network dispatch coordination tool. Read `README.md`, `DECISIONS.md`, and `CODEX_PROJECT_BRIEF.md` before making architectural decisions.

## Non-negotiable constraints

- Follow `DECISIONS.md`. It supersedes the older cloud-based Gemini proposal.
- Do not add Firebase, Firestore, Firebase Auth, Vercel, Google Cloud, Google Maps Platform APIs, paid services, subscriptions, cloud databases, external telemetry, or API keys to V1.
- Do not make any network request to Google Maps APIs. Only generate ordinary Google Maps website direction URLs for manual use by dispatchers.
- Do not request or configure billing details, payment methods, or cloud credentials.
- Do not publish/deploy the application to the public internet. V1 is LAN-only.
- Do not store member names, phone numbers, benefit levels, or payment information. The parser must discard these fields.
- Do not invent road ETAs, road distances, GPS locations, or live traffic. Use dispatcher-entered values and label their source/time.
- Never automatically assign a call or silently override a hard equipment restriction.

## Recommended architecture

Use a small TypeScript project with:

- React + Vite for the browser UI.
- Node.js + Express for the local server/API.
- Socket.IO for live synchronization between browsers.
- SQLite stored on the host computer for reusable settings and current-shift data.
- A maintained SQLite library compatible with the chosen Node.js LTS version (prefer `better-sqlite3` if compatibility/build support is confirmed; otherwise select a reliable maintained alternative and document the choice).
- Zod or an equivalent runtime schema validator for API payloads.
- Vitest for unit tests; Playwright may be added for focused end-to-end tests if useful.
- One production server process that serves the built Vite frontend and API/socket endpoint on a single configurable port.

Keep domain logic in framework-independent modules so it can be tested without rendering React components. Prefer a clear project structure such as:

```text
src/
  client/
    components/
    features/
      calls/
      drivers/
      recommendations/
      settings/
    hooks/
    pages/
    styles/
  server/
    api/
    db/
    realtime/
    services/
  shared/
    domain/
    schemas/
    constants/
    utils/
tests/
data/                 # runtime database; must be gitignored
```

Adapt this structure if the framework tooling requires it, but keep client/server/shared responsibilities separate.

## LAN and security

- The server may bind to `0.0.0.0` so other office computers can reach it, but document that Windows Firewall must allow the port only on the Private network profile and only from the trusted office LAN where practical.
- Never configure router port forwarding, UPnP exposure, public tunnels, or public deployment.
- Do not assume that a LAN is private if it is shared with visitors/other tenants. Document the limitation and provide an optional lightweight local access PIN only if it can be implemented safely without a cloud identity provider; do not force a login by default.
- Validate all server inputs. Escape rendered user text. Avoid unsafe HTML rendering.
- Do not log raw AAA paste blocks or sensitive data. Log only safe error information and non-sensitive event metadata.
- Configure CORS/socket origin checks for the local application origin; do not allow arbitrary origins by default.

## Data and concurrency

- Persist reusable station/settings, driver templates, and vehicle templates.
- Persist the current shift in the local DB so browser refreshes and a server restart do not erase the live board.
- On explicit End Shift & Clear Board, transactionally delete all shift-specific data: calls, queue links, current shift driver/vehicle assignments, current positions, completed-call cards, and shift activity events. Keep reusable settings/templates.
- Do not clear shift data on page close, tab close, or ordinary app restart.
- Add transaction/version/revision checks for assignment, cancellation, queue reordering, phase updates, and shift reset.
- Use Socket.IO events to broadcast committed changes after the database transaction succeeds. Never broadcast an uncommitted mutation.
- Timers must be derived from timestamps/remaining-duration state in the client; do not write to SQLite or broadcast every second.
- Use server-authoritative timestamps for persisted changes.

## Routing and ETA honesty

- Generate encoded Google Maps directions links using `https://www.google.com/maps/dir/?api=1&origin=...&destination=...&travelmode=driving` (include waypoints only when appropriate).
- A dispatcher manually checks the map and enters ETA/minutes and optional road miles. Store the entered-at timestamp and input source.
- Show stale route inputs and require refresh/confirmation when materially outdated.
- The recommendation engine must return a clear `needs_route_check`/provisional state when required route inputs are missing.
- If calculating straight-line distance for a visual aid, label it explicitly as straight-line, never as road distance or a driving ETA.

## Domain safety

- Implement equipment eligibility as a pure, thoroughly tested function.
- FWD wheel-lift tow is allowed for long-distance work, subject to other route/vehicle conditions.
- RWD/AWD/4WD wheel-lift tow is allowed only up to the configurable short-tow cap (default 4 road miles) and only when no highway route is involved.
- Flatbed supports all drivetrains and service types except tight-clearance/garage disqualification.
- Light-service trucks cannot perform T6 tow.
- Unknown drivetrain produces a warning and cannot be treated as confirmed safe.
- COD is a job source flag, not a service code; COD jobs occupy the driver like other jobs and have no payment-accounting feature.
- Emergency is a priority flag from parsing or dispatcher toggle; dispatch remains human-controlled.

## Quality requirements

- TypeScript strict mode.
- Small, comprehensible modules with explicit types.
- Unit tests for parser, equipment rules, lifecycle transitions, ETA calculations, concurrency/revision conflict handling, and shift reset.
- Accessible labels and keyboard-operable controls.
- High-density dark UI with readable contrast and responsive fallback for smaller screens.
- No fake buttons: every visible control must work or be explicitly marked as a future placeholder and excluded from V1 UI.
- Add useful loading, validation, empty, stale-data, and error states.
- Do not silently ignore errors.
- Keep dependencies minimal and avoid unnecessary packages.

## Codex workflow

1. Inspect the repository and these documents before coding.
2. Work in small stages from `CODEX_PHASE_PROMPTS.md`.
3. Before each stage, summarize the intended changes and assumptions.
4. Implement only the requested stage; do not jump ahead to cloud integrations or advanced features.
5. Run tests, typecheck, and lint after meaningful changes. Fix failures before reporting completion.
6. Update README and relevant docs when commands, architecture, or behavior change.
7. At the end of each stage, report files changed, commands run, tests passed/failed, known limitations, and the exact next step.
8. Never claim a test passed unless it was actually run and passed.
