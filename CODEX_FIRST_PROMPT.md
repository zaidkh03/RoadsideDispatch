# First Prompt for Codex — Roadside Dispatch Board V1

Open Codex in the root of the Roadside Dispatch project folder and paste the following:

---

You are working on **Roadside Dispatch Board V1**.

Before coding, read these repository files completely:
- `AGENTS.md`
- `README.md`
- `DECISIONS.md`
- `CODEX_PROJECT_BRIEF.md`
- `CODEX_PHASE_PROMPTS.md`

The V1 goal is a **$0-cost local-network dispatch board**. One Windows computer hosts the application; other dispatchers access it through the same trusted office LAN. The app uses React + Vite + TypeScript, Node + Express, Socket.IO, and local SQLite.

Critical constraints:
- Do not use Firebase, Vercel, Google Cloud, Google Maps Platform APIs, paid APIs, or cloud services.
- Do not request billing credentials, API keys, or subscriptions.
- Google Maps is used only through normal direction links opened in the browser. Dispatchers manually inspect traffic and enter ETA/distance.
- No public deployment, public tunnel, router port forwarding, or internet exposure.
- No member names, phone numbers, benefit levels, or payment details may be retained.
- All dispatchers have equal permissions; no custom login for V1.
- Calls and current-shift operational data are cleared only by an explicit End Shift & Clear Board action. Persistent settings and driver/vehicle templates remain.
- The app recommends but never automatically assigns.

## Your task now — Stage 1 only

1. Inspect the existing repository and report its current state. Do not delete or overwrite existing user work without explaining what will change.
2. Propose the exact initial folder structure and dependencies. Choose a SQLite library compatible with the installed Node.js LTS and explain the choice briefly.
3. Scaffold the minimal working application:
   - React + Vite + TypeScript client.
   - Node + Express + TypeScript server.
   - Socket.IO connection shell (no database synchronization yet).
   - Shared typed domain placeholder modules.
   - One command to run client and server in development.
   - One production command that builds the client and serves it from the local server.
4. Create a dark-mode three-column dashboard shell with clearly labelled placeholder sections:
   - Left: New Call / AAA Paste Parser.
   - Center: Live Driver Lanes.
   - Right: Recommendations.
5. Use clearly marked synthetic/mock data only. Do not add real personal/member data.
6. Add basic health/status indicators for local server and socket connection.
7. Add a README section with exact install/run commands and explain that LAN hosting will be configured in a later stage.
8. Add appropriate `.gitignore` entries for `node_modules`, build outputs, local `.env`, SQLite/database files, logs, and operational data.
9. Add a minimal test setup and at least one smoke/unit test proving the scaffold works.
10. Run install, lint, typecheck, and tests. Fix failures before stopping.

Do not implement parser, actual SQLite schema, route links, recommendation logic, Firebase, Google Maps API, Vercel, authentication, or deployment in this stage.

At the end, report:
- Files created/changed.
- Dependencies and why they were selected.
- Commands run and actual results.
- Any assumptions or issues.
- The exact next stage from `CODEX_PHASE_PROMPTS.md`.

Do not silently proceed to Stage 2.

---
