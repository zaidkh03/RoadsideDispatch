# Codex Phase Prompts — Use Sequentially

Run only one stage at a time. Review the code and test results before sending the next prompt. Codex must follow `AGENTS.md`, `DECISIONS.md`, and `CODEX_PROJECT_BRIEF.md` throughout.

## Stage 2 — Settings, driver/vehicle templates, and shift start

Implement the settings and shift-roster foundation described in `CODEX_PROJECT_BRIEF.md`.

Requirements:
- Persist station/garage address and default service-duration/equipment settings.
- Create reusable driver templates and reusable vehicle templates. A driver is not permanently tied to a vehicle.
- At shift start, select/add drivers and pair each selected driver with the vehicle they are using that shift.
- Initial seeded examples may include two flatbeds, one wheel-lift, and one light-service truck, but all entries must be editable.
- Add Start Shift, current shift status, and a safe End Shift & Clear Board confirmation shell. Do not implement destructive deletion until the data model is ready.
- All dispatchers have equal permissions.
- Use synthetic data only.
- Add validation, types, API tests, and UI tests as appropriate.
- Run lint, typecheck, and tests. Report actual results and stop before Stage 3.

## Stage 3 — AAA parser and call pool

Implement a robust, label-based parser for the common AAA pasted block format.

Extract only:
- Call ID.
- Work/service type and mapped supported code (T1, T3, T4, T5, T6, T7) where recognizable.
- Street & City pickup/service address.
- Vehicle description.
- Explicit emergency/red marker if present.

For a second T6 drop-off block, extract only the drop-off address.

Strict privacy rules:
- Do not persist member/contact name, phone number, benefit level, PTA/timestamps, or unrelated metadata.
- Add tests proving these fields are discarded from parser output and database/API records.
- Do not log raw pasted text.

UI:
- Three paste/context boxes.
- Drop-off box appears for T6.
- Manual service-code/type and drivetrain correction.
- Emergency, tight-clearance, highway, and COD flags.
- Editable parsed preview and parser warnings.
- Add call to the unassigned call pool; do not assign automatically.
- COD must be represented as source=COD plus a real service type, not as a service code by itself.

Use synthetic anonymized fixtures for each supported service. Run tests and stop before Stage 4.

## Stage 4 — Driver lifecycle, timers, location, cancellation, completed cards

Implement the driver and job lifecycle.

Phases:
- Available.
- En Route to Pickup/Service.
- On Scene.
- En Route to Drop-off (T6 only).
- Completed.
- Canceled/No-Show.

Implement:
- +5m, +10m, +15m, -5m adjustment buttons.
- Mark On Scene.
- Mark Loaded / To Drop-off for T6.
- Complete Now.
- Cancel / No-Show available from every phase.
- Manual last-known-location update using pasted address or coordinates; record timestamp and source label (e.g. dispatcher/Zoner).
- Explicit Return to Station action.
- Completed/canceled cards are dimmed/read-only until shift end and show call ID, vehicle, pickup/drop-off, and copy controls.

Cancellation behavior:
- Release driver and use the latest confirmed position, not automatically the garage or prior drop-off.
- Warn if location is stale or absent and request a new update.
- Never infer precise road position from elapsed time or half-distance.

Timer behavior:
- Derive display from timestamps/state; do not persist a write every second.
- Manual adjustments affect the current phase's expected remaining time.
- Apply the default durations in `DECISIONS.md`, but load the editable values from settings.

Add thorough transition and timer tests. Stop before Stage 5.

## Stage 5 — SQLite persistence, Socket.IO synchronization, and conflict safety

Implement local SQLite storage and multi-browser synchronization.

Requirements:
- Persist reusable settings, driver templates, and vehicle templates.
- Persist current shift state so refresh/restart does not lose the board.
- Do not clear on browser/tab close or app restart.
- Store the local SQLite file outside tracked source and ensure `.gitignore` excludes DB/WAL/journal files.
- Use server-side transactions for assignments, queue changes, phase updates, location updates, cancellations, and shift reset.
- Add revisions/version checks. Reject stale/conflicting requests with a conflict response and refresh the client.
- Broadcast Socket.IO events only after successful transaction commit.
- Ensure simultaneous dispatchers cannot silently assign the same call to two drivers.
- Implement End Shift & Clear Board as an explicit confirmed transaction deleting all operational current-shift records but preserving station/settings/driver/vehicle templates.
- Do not log private pasted text or member data.

Test transaction rollback, revision conflicts, multi-client event updates (where feasible), and shift reset preservation. Stop before Stage 6.

## Stage 6 — Google Maps website links and manual route inputs

Implement route checking without any Google Maps Platform API.

Requirements:
- Generate correctly URL-encoded Google Maps driving directions links from the driver's current/last known location to a pickup/service address.
- Generate pickup-to-drop-off links for T6.
- Generate relevant links for queue legs and candidate comparisons.
- Open links in a new browser tab.
- Provide manual ETA-in-minutes and optional road-distance-in-miles fields.
- Record entry timestamp and source label; mark values stale after a configurable age or when origin/destination changes.
- Clearly label these values as dispatcher-entered, not automatically fetched.
- Do not scrape Google Maps, parse its page, call APIs, or claim that the app retrieved traffic.
- If route data is missing/stale, require refresh or mark recommendation provisional.

Add tests for link construction, encoding, and stale input handling. Stop before Stage 7.

## Stage 7 — Equipment rules and transparent recommendation engine

Implement the pure equipment eligibility function and V1 driver ranking.

Must match `DECISIONS.md`:
- Flatbed: all service types/drivetrains, except tight-clearance/garage disqualification.
- Wheel-Lift: appropriate towing and light-service. FWD tow can be long distance. RWD/AWD/4WD tow only up to configurable 4 road miles by default and only when highway is false.
- Light Service: light jobs only; disqualified from T6.
- Unknown drivetrain warns and cannot silently pass as safe.
- Prefer Light Service over tow trucks for comparable light-service ETAs, but do not sacrifice a materially faster arrival.

Recommendation behavior:
- Primary objective: shortest predicted time to reach member among eligible drivers.
- Include driver's current phase, remaining phase time, queue workload/order, last known location, and manual route ETA inputs.
- Support append as default and only support insertion where all necessary manual route legs are provided.
- Show exact calculation breakdown and eligibility explanation.
- If route data is missing, do not make up a number; show `Needs route check` or clearly provisional ranking.
- Never auto-assign. Dispatcher confirms.

Add comprehensive tests for equipment and rankings. Stop before Stage 8.

## Stage 8 — Emergency handling and queue insertion

Implement emergency/red handling and controlled insertion.

- Emergency may come from parsed text or manual toggle.
- Rank fastest eligible driver using confirmed/manual data.
- Show whether a queued call would be delayed or a current en-route call would be preempted.
- Preserve the original call and its details when moving it behind an emergency.
- Require dispatcher confirmation for any preemption/reorder.
- Support light-service insertion between queued calls when relevant route ETA values are present.
- Display the expected impact on each displaced call.
- Do not auto-assign, auto-cancel, or invent route detours.
- Use Socket.IO transactions/version checks for every change.

Test emergency priority, preemption rollback, missing route inputs, and multi-dispatcher conflicts. Stop before Stage 9.

## Stage 9 — Optional optimization enhancements

Only after Stages 1–8 are stable and reviewed:

- Cross-driver queued-call swap opportunities with a configurable 10-minute combined travel-time savings threshold.
- Mid-tow/on-the-way detour suggestions using manually verified route options.
- More advanced light-service insertion scoring.

Every suggestion must show the route inputs and estimated impact. Do not claim precise current driver position or automatic traffic data. Suggestions are dismissible and never applied without dispatcher confirmation.

## Stage 10 — LAN operation, hardening, and pilot readiness

Prepare the app for the office pilot.

- Production server serves the built frontend and API/socket on one port.
- Add a LAN mode that binds to a LAN-accessible interface only when explicitly enabled.
- Document finding the host IP with `ipconfig`.
- Document Windows Firewall rules to permit the selected port only on the Private profile and trusted office subnet where practical.
- Ensure no public deployment, port forwarding, public tunnel, or outside-network access is required.
- Add connection loss/reconnect states and a clear warning if the host server is offline.
- Verify concurrent updates from at least two browser clients.
- Verify no sensitive AAA fields are persisted or logged.
- Verify End Shift & Clear Board retains settings/templates but removes all shift operations.
- Run all tests, typecheck, lint, and production build.
- Produce a concise operator guide and pilot checklist.

Do not state that the app is secure/private without explaining the office LAN and firewall assumptions.
