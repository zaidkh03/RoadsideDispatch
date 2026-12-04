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

## Expected local addresses

During development the host may run the app at `http://localhost:3000`.

For other computers on the office network, the host may be reached at:

`http://<HOST-LAN-IP>:3000`

Find the host IP using `ipconfig` in Windows Command Prompt. Use a private LAN IPv4 address (commonly `192.168.x.x` or `10.x.x.x`). Do not expose the application to the public internet, configure router port forwarding, or use public tunnels for V1.

## Data files and secrets

- Local database files must be ignored by Git (for example `data/*.sqlite`, `data/*.db`, and related journal/WAL files).
- Never commit `.env`, real operational data, member data, credentials, API keys, or screenshots containing personal data.
- V1 should not require API keys or cloud credentials. `.env.example` documents local configuration only.

## Important limitation

The free V1 does **not** call the Google Maps Routes API. It cannot automatically retrieve road distance, live traffic, or ETA. It opens a Google Maps directions page and relies on a dispatcher to enter the visible estimate. The recommendation engine operates on dispatcher-confirmed route values and clearly marks missing or stale values. This is deliberate to avoid billing and payment-card risk.
