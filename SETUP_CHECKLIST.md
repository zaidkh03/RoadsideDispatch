# Setup Checklist — Roadside Dispatch Board V1

## A. Accounts and services

| Item | What to do | Cost target |
|---|---|---:|
| GitHub | Use your existing personal account; create a private repository | $0 on Free plan |
| Codex | Use your already-installed Codex and existing OpenAI account | No new project account |
| Node.js | Install current Node.js LTS | $0 |
| Git | Install Git for Windows if not already installed | $0 |
| React/Vite/Express/Socket.IO/SQLite | Codex installs project dependencies locally | $0 software license for this use |
| Firebase | Not used in V1 | $0 |
| Google Cloud / Maps API | Not used in V1; do not enable billing | $0 |
| Vercel | Not used for V1 hosting | $0 |
| Domain | Not needed; use private LAN IP | $0 |

Do not create a new Gmail account for V1. Do not select a Google Maps subscription or enable a Google Maps Platform billing account. Do not upgrade Vercel or Firebase for this local version.

## B. Prepare the host computer

1. Choose the Windows computer that will host the board for the whole shift. It should stay powered on and connected to the office network.
2. Install Node.js LTS from `https://nodejs.org/`.
3. Install Git for Windows from `https://git-scm.com/downloads` if needed.
4. Open PowerShell and verify:

```powershell
node -v
npm -v
git --version
```

5. Use the existing project folder. Do not create a second project folder unless the current one is unsuitable.
6. Keep the host and dispatcher computers on the same trusted office Wi-Fi/Ethernet LAN.

## C. Prepare GitHub

1. Sign in to your existing personal GitHub account.
2. Create a new repository named `roadside-dispatch-board` (or your preferred name).
3. Set visibility to **Private**.
4. Do not add a README, `.gitignore`, or license through GitHub if the local project already contains these files.
5. Connect the local folder after checking its current Git status and remotes.

Typical commands if this folder is not already a Git repository:

```powershell
git init
git add .
git commit -m "chore: add Roadside Dispatch V1 specification"
git branch -M main
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/roadside-dispatch-board.git
git push -u origin main
```

If `git remote -v` already shows an `origin`, do not add it again. If the folder already has commits or work, inspect `git status` before committing. Never force-push or overwrite an existing repository without understanding its contents.

## D. Put the starter documents in the project folder

1. Download and extract `Roadside_Dispatch_V1_Codex_Starter.zip` into your existing project folder.
2. Confirm the following files are at the repository root:
   - `README.md`
   - `AGENTS.md`
   - `DECISIONS.md`
   - `CODEX_PROJECT_BRIEF.md`
   - `CODEX_FIRST_PROMPT.md`
   - `CODEX_PHASE_PROMPTS.md`
   - `SETUP_CHECKLIST.md`
   - `.env.example`
3. If you already have a file with one of these names, back it up before replacing it.
4. Commit the documentation to your private GitHub repository.

## E. Start Codex

1. Open Codex in the actual project folder (the folder containing `AGENTS.md`).
2. Confirm Codex can see the repository files.
3. Open `CODEX_FIRST_PROMPT.md` and paste the entire prompt into Codex.
4. Let Codex complete **Stage 1 only**.
5. Review the files changed and actual test results. Do not ask it to implement all phases in one prompt.
6. Commit the working Stage 1 before moving on.
7. Use the next prompt in `CODEX_PHASE_PROMPTS.md` only after reviewing the previous stage.

## F. After the application is implemented — office LAN setup

The exact port and run commands will be confirmed by Codex and documented in README. The intended pattern is:

1. On the host computer, start the production server in LAN mode.
2. Run `ipconfig` and find the active adapter's IPv4 address (for example, `192.168.1.100`).
3. On the host, test `http://localhost:3000`.
4. On another office computer, test `http://192.168.1.100:3000` using the actual host IP and configured port.
5. If Windows Firewall asks, allow the app only on **Private networks**. Do not allow Public networks.
6. If access does not work, check that both computers are on the same subnet/network and that the host firewall permits the app port from the trusted office network. Do not solve this by opening router ports to the internet.
7. Optionally reserve the host computer's private IP address in the office router so the address does not change. Do not create port forwarding.

Important: Anyone on the permitted office LAN may be able to access the board because V1 has no login. If the LAN is shared with people outside the dispatch team, add a local access PIN or IP allow-list before using it with live locations/addresses.

## G. Shift operating routine

At shift start:
1. Open the host application.
2. Start a new shift.
3. Confirm station/garage address.
4. Select the drivers who are online.
5. Pair each driver with the vehicle number/type they are actually using today.
6. Confirm each starting/last-known location.

During shift:
1. Paste the AAA call into the parser.
2. Check/edit the parsed fields and flags.
3. For routes, open Google Maps from the candidate card, inspect current traffic, and enter the ETA and road distance manually.
4. Review equipment eligibility and recommendation explanations.
5. Dispatcher confirms the assignment.
6. Update phases, time adjustments, and driver location as needed.
7. On cancellation, update the latest known position from the driver tracking tool before relying on a new ETA where practical.

At shift end:
1. Review active calls and decide how to handle any unfinished work outside this tool.
2. Click End Shift & Clear Board.
3. Confirm deletion of current-shift calls, queues, locations, and completed cards.
4. Reusable station settings, driver templates, and vehicle templates remain for the next shift.

## H. Zero-billing guardrails

- Do not enable Google Maps Platform billing or create paid API keys.
- Do not add Firebase or Vercel to the V1 app.
- Do not connect any external paid service or subscription.
- Do not deploy a public website.
- Keep the GitHub repository private.
- Keep runtime SQLite files and any shift data out of Git.
