# Project Brief — Roadside Dispatch Board V1

## 1. Product purpose

Build a real-time, multi-dispatcher web application that helps a small roadside-assistance dispatch team organize active drivers, calls, locations, service phases, queues, and ETA decisions. It sits alongside the existing AAA dispatch console and the team's existing driver-tracking tool.

The product is a **decision-support board**, not a replacement for AAA, not an automated dispatch authority, and not an accounting system. Dispatchers remain responsible for talking to members/drivers, verifying safety and coverage, and confirming assignments.

V1 is intentionally designed for **$0 infrastructure cost** and local use in one office. One computer hosts the application; other dispatchers connect through the same trusted Wi-Fi/Ethernet LAN.

## 2. V1 technical architecture and cost constraints

### Required stack

- React + Vite + TypeScript frontend.
- Node.js + Express backend.
- Socket.IO for multi-browser real-time synchronization.
- SQLite database stored locally on the host computer.
- TypeScript domain logic shared between client and server where appropriate.
- Unit tests (Vitest recommended).

### Explicitly out of scope for V1

- Vercel hosting or any public cloud deployment.
- Firebase, Firestore, Firebase Authentication.
- Google Cloud project, Google Maps Platform API, Routes API, Distance Matrix API, Places API, Maps JavaScript API, or any other billed Google API.
- Any API that requires payment details, a subscription, paid credits, or pay-as-you-go billing.
- Public domain, public tunnel, router port forwarding, external server, or paid hosting.
- GPS integration with the tracking system. The dispatcher manually pastes the driver's latest known location.

Do not add these services unless the owner explicitly requests a later paid/cloud upgrade.

### Local-network model

- Host computer runs the Node server and SQLite database.
- Server binds to a configurable port (default 3000) and a LAN-accessible interface when run in LAN mode.
- Dispatchers open `http://<HOST-LAN-IP>:3000` in their browsers.
- The host must remain powered on and connected to the network during the shift.
- No custom login is required in V1. All people permitted onto the trusted office LAN have equal dispatcher capabilities.
- Document Windows Firewall instructions: permit the app port only on the Private network profile; do not allow public-network access. Do not set up router port forwarding or remote access.
- If the office LAN is shared or not trusted, recommend an optional local PIN/IP allow-list rather than pretending LAN access is private.

### Database lifecycle

Persist these reusable records:
- Station/garage configuration.
- Default service-duration settings.
- Wheel-lift short-tow mileage limit.
- Swap threshold if/when swap feature is implemented.
- Driver templates (names/labels and active/archived state).
- Vehicle templates (vehicle number/label and truck type).

Persist these operational records only for the current shift:
- Shift session and selected drivers/vehicles.
- Current driver states, phases, location observations, and timers.
- Active calls and their parsed fields.
- Queued calls and ordering.
- Manual route ETA/distance inputs and timestamps.
- Completed/canceled call cards.
- Temporary shift activity/conflict events.

The current shift must survive page refresh and app/server restart. When a dispatcher explicitly confirms **End Shift & Clear Board**, transactionally delete all shift-specific records while preserving reusable settings, driver templates, and vehicle templates. Do not clear data when a browser closes.

Local SQLite files and any operational exports must be gitignored. Never commit a live database.

## 3. Core UI — three-column dispatch workspace

Create a high-density, readable dark-mode dashboard suitable for a second monitor. Avoid visual clutter and excessive animations. The layout may collapse for smaller screens but should optimize for desktop.

### Top bar

Show:
- Application name and local-host/connection status.
- Current shift status and time started.
- Number of available, busy, and active drivers.
- Emergency/Red call indicator if one or more are active.
- Swap-opportunity indicator only when the swap feature is implemented and supported by real inputs.
- Settings button.
- End Shift & Clear Board button with confirmation and a summary of what will be deleted.

Show a small connection indicator for each browser if practical (connected/reconnecting/offline). No in-app user accounts are required. A dispatcher label such as “Desk 1” may be entered locally for activity attribution, but it is not an authentication mechanism.

### Left column — New Call / Smart Parser

Provide three sections:

**Box 1 — Pickup / Primary AAA paste (required)**
- Multiline paste area for the complete AAA call text block.
- Parse button or automatic parse after paste.
- Extract call ID, service/work type, pickup/service address, vehicle description, and explicit emergency marker if present.
- Detect service code where possible: T1, T3, T4, T5, T6, T7.
- Do not retain member/contact name, phone number, benefit level, call timestamp, or unrelated metadata.

**Box 2 — Drop-off AAA paste (required for T6, hidden/optional for light service)**
- Accept a second block with the same general format.
- Extract only the drop-off street/city address and any minimum non-sensitive information needed for confirmation.
- Do not copy contact/member fields into the call record.

**Box 3 — Context and flags**
- Notes (dispatcher operational notes; warn users not to paste member phone/name).
- Emergency / Red toggle.
- Tight clearance / garage toggle.
- Highway route involved toggle.
- COD source toggle.
- Optional manual drivetrain selector: FWD, RWD, AWD/4WD, Unknown.
- Manual call source/service selector when parser cannot confidently determine it.

**Parsed preview**
- Editable Call ID, service code/type, vehicle description, drivetrain, pickup and drop-off.
- Show parser warnings and uncertain fields.
- Show an explicit privacy note that member names and phone numbers are discarded.
- Provide copy buttons for addresses after the call is created.

The primary action should be **Add to Call Pool / Analyze Drivers**. Do not auto-assign.

### Center column — Live Driver Lanes

Display one lane/card per driver active in the current shift.

Each driver header shows:
- Driver name.
- Assigned vehicle number.
- Truck type: Flatbed, Wheel-Lift, Light Service.
- Current status.
- Last confirmed location (or source label) and update age.
- Current estimated availability, if computable from confirmed/manual inputs.

Driver actions:
- Update Last Known Location: paste address or coordinates; store source and timestamp; allow dispatcher to mark “current/confirmed.”
- Open Google Maps route to a selected destination.
- Return to Station (explicit action only).
- Start/update active call phase.

Active call card shows:
- Call ID and service type.
- Vehicle/drivetrain.
- Pickup and, for T6, drop-off.
- Emergency styling (red), COD styling (amber), normal styling otherwise.
- Phase and estimated remaining time.
- +5m, +10m, +15m, -5m adjustment buttons.
- Mark On Scene.
- Mark Loaded / En Route to Drop-off (tow only).
- Complete Now.
- Cancel / No-Show.
- Copy pickup/drop-off address buttons.

Timer behavior:
- Use timestamps and phase-duration values; do not write a database update every second.
- Add/subtract time from the remaining time of the current phase or adjust the phase's expected completion estimate. Make the effect visible and test it.
- Mark On Scene and Mark Loaded are explicit dispatcher overrides that transition the job phase immediately and record the override timestamp.
- Allow cancellation/no-show from any phase.

Queues:
- Display queued calls in order, with position, emergency/COD indicators, destination, and manual/estimated arrival information.
- Support move up/down/reorder and remove/cancel controls.
- Reordering must be synchronized and conflict-safe across dispatchers.

Completed calls:
- Display in a collapsed or lower section as dimmed/grey read-only cards until shift end.
- Hover or open details to show call ID, vehicle, pickup, and drop-off.
- Include copy-address controls.
- Do not allow completed cards to alter active driver state.

### Right column — Decision and Recommendation Feed

After analysis, display:
- #1 Recommended.
- #2 Runner-up.
- #3 Alternative when available.
- Disqualified drivers with exact reason.
- Route values and whether they were dispatcher-entered or are missing/stale.
- Candidate placement: append after queue, insert between calls, or emergency preemption where supported.
- ETA to member, road miles (when entered), estimated driver availability, and impact on existing calls.
- Clear warnings for unknown drivetrain, tight clearance, highway, stale location, missing route, or stale ETA.

The recommendation feed must never invent route numbers. If required inputs are missing, prompt the dispatcher to check the Google Maps link and enter the result. It can provide a provisional ranking based on currently known values, clearly labelled as provisional.

## 4. Service codes, job sources, and classification

Supported AAA service codes:

| Code | Service | Category | Locations |
|---|---|---|---|
| T1 | Flat Tire | Light service | One service location |
| T3 | Battery | Light service | One service location |
| T4 | Unknown Issue | Light service | One service location |
| T5 | Fuel | Light service | One service location |
| T6 | Tow | Tow | Pickup and drop-off |
| T7 | Lockout | Light service | One service location |
| COD | Job source, not a service code | Any supported service | Based on selected service |

A COD call is a non-AAA/private job. It may be a tow or light service. Keep a `source` field (AAA/COD) separate from `serviceCode`/`serviceType`. COD occupies the driver's time and must block availability exactly like other calls. Do not create a payment ledger or require a COD amount in V1.

Parser must be label-based and resilient to line order/whitespace variation. Use the sample supplied in project context as a fixture, but create synthetic, anonymized fixtures for all service types. Do not store member/contact data even if the parser sees those lines.

## 5. Driver and vehicle setup

Drivers and vehicles are separate reusable templates. A driver can be assigned a different vehicle on different shifts.

At shift start:
1. Select an existing driver or add a driver template.
2. Select an existing vehicle or add a vehicle template.
3. Vehicle template contains vehicle number/label and truck type.
4. Driver and vehicle become part of the current shift roster.
5. Driver starts Available at the configured station/garage unless dispatcher enters another confirmed start location.

Initial editable examples:
- Two Flatbed vehicles.
- One Wheel-Lift vehicle.
- One Light Service vehicle.

Do not assume those counts are fixed.

## 6. Equipment eligibility and safety rules

Implement as pure domain logic with thorough tests.

### Flatbed
- Can handle all listed service types and all drivetrains (FWD, RWD, AWD, 4WD), subject to appropriate vehicle/capacity restrictions.
- Hard disqualification when Tight Clearance / Garage is selected because the flatbed cannot enter the restricted location.

### Wheel-Lift
- Can handle appropriate tow calls and light-service calls.
- FWD towing is allowed for long distances, subject to route and site constraints.
- RWD, AWD, and 4WD towing is allowed only when road distance is at or below the configurable short-tow limit (default 4 miles) AND the route does not involve highway travel.
- If RWD/AWD/4WD tow distance exceeds the limit, or highway is involved, disqualify Wheel-Lift.
- Unknown drivetrain: warn and require dispatcher confirmation; do not silently treat as FWD.

### Light Service truck
- Eligible for T1, T3, T4, T5, T7 and light-service COD calls.
- Hard disqualification for T6 towing.

### Ranking preference
- When a light-service truck and a tow truck have comparable arrival ETAs for a light call, prefer the light-service truck to preserve tow capacity.
- This is a soft preference and must not override a materially faster arrival or a safety constraint.

Do not invent payload/tow-capacity rules beyond the above. Keep additional constraints configurable or documented as unresolved operational policy.

## 7. Driver lifecycle and location tracking

Driver states:
- Available / At Station or Last Known Location.
- En Route to Pickup/Service.
- On Scene.
- En Route to Drop-off (T6 only).
- Available after completion/cancellation.

Effective location handling:
- Every driver has a last confirmed location (station address initially), a location timestamp, and a source label (manual/Zoner/dispatcher-confirmed/last completed drop-off).
- Dispatcher can paste a street address or latitude/longitude from the existing tracking tool and confirm it.
- The UI displays when the location was last updated and warns when stale.
- Do not calculate a precise road position as half the straight-line distance or infer location from elapsed time.
- If a cancellation/no-show occurs during any phase, mark the driver available using the latest confirmed location. Do not send the driver back to the garage or previous drop-off by default.
- If no newer location exists, use a clearly-labelled fallback (last confirmed location, previous completed drop-off, or station) and request a location refresh.
- During En Route to Pickup, a dispatcher may update the driver's current position from the tracking map.
- During a tow to drop-off, a dispatcher may similarly update the location.

Location updates should be a standalone action, not embedded only in cancellation. A dispatcher may update a driver's location at any time.

## 8. Service durations and manual time adjustments

Defaults (all configurable):

| Job phase/service | Default |
|---|---:|
| Tow hookup/on-scene | 10 minutes |
| Tow unload/drop-off buffer | 10 minutes |
| T1 Flat Tire | 15 minutes |
| T3 Battery | 12 minutes |
| T4 Unknown | 15 minutes |
| T5 Fuel | 10 minutes |
| T7 Lockout | 10 minutes |

Actions on the driver card:
- +5m, +10m, +15m: extend remaining time/expected completion for current phase.
- -5m: reduce remaining time, never below zero.
- Mark On Scene: switch phase to service/on-scene and use the configured duration.
- Mark Loaded / To Drop-off: T6 tow only; switch to drop-off travel phase and require/confirm the relevant Maps ETA if absent.
- Complete Now: complete current call and set effective location to the service address for light service or drop-off address for T6, unless a newer confirmed location is entered.
- Cancel / No-Show: available from any phase; restore driver availability at the latest confirmed position and preserve prior completed-job history for the shift.

All manual adjustments should be synchronized and appear in the lightweight shift activity log.

## 9. Routing links and manual ETA workflow

No paid routing API is allowed in V1.

Generate Google Maps website links for driving routes:

`https://www.google.com/maps/dir/?api=1&origin=<encoded-origin>&destination=<encoded-destination>&travelmode=driving`

Use URL encoding. For T6, allow pickup-to-drop-off links. For candidate selection, allow current driver location to new pickup. For queue projections, create relevant leg links.

Dispatcher workflow:
1. Click **Check route in Google Maps** on a driver/call candidate.
2. Inspect current traffic and Google Maps route options.
3. Enter ETA in minutes and optional road distance in miles.
4. Save; the app records timestamp and source as dispatcher-entered.
5. Recommendation engine recalculates from the entered values.

Route value rules:
- Do not use straight-line distance as a substitute for road distance.
- Do not claim the link itself gives the app an ETA.
- Mark missing and stale route values.
- Allow a dispatcher to refresh/update them.
- Store the last confirmed route value for the current shift only.

## 10. Recommendation engine — V1 and staged enhancements

### Primary objective

Recommend the eligible driver with the shortest dispatcher-confirmed predicted time to reach the member, accounting for driver phase, remaining time, queue, and location.

### Inputs
- Current/last known driver location and age.
- Active call phase and remaining time.
- Current queue order and expected work durations.
- Dispatcher-entered route ETA/distance values for required legs.
- Truck type, drivetrain, tight clearance, highway flag, service code, emergency flag.

### V1 behavior
- Filter disqualified equipment first.
- Calculate the earliest plausible arrival to the new call using known phase/queue schedule plus route ETA values.
- Present append-to-end as the default placement.
- Support simple light-service insertion between queued calls only when all needed route ETAs and service durations are known.
- Show the effect on previously queued calls.
- Give exact explanations and show the input values used.
- If required route values are missing, label the candidate `Needs route check` or `Provisional`; never fill the gap with a fabricated ETA.

### Emergency / Red
- Can be detected from a parser marker if present; dispatcher can always use a Red/Emergency toggle.
- Red is high priority, but the application is advisory only.
- Compare the fastest eligible arrival options.
- Show if an existing queued call would be delayed or if a current en-route job would need to be diverted/preempted.
- Require explicit dispatcher confirmation and preserve the original call in the queue if preempted.
- Do not automatically reassign or cancel any job.

### Later optimization (implement only after core behavior is stable)
- In-between insertion for light services.
- Emergency preemption of en-route work.
- On-the-way/mid-tow detour using manually checked route alternatives.
- Cross-driver queued-call swap detector with configurable savings threshold (default 10 minutes).

These advanced features must use actual/manual route inputs and label their estimates. Do not claim exact corridor detour or current position without enough information.

## 11. Multi-dispatcher synchronization and conflict handling

- All browsers share the same server/database state.
- Use Socket.IO to broadcast changes only after server-side transactions commit.
- Use a monotonically increasing revision/version for mutable shift entities and/or board state.
- Use database transactions for assignments, queue reorder, phase changes, cancellations, and shift reset.
- If a client submits a stale revision, return a conflict response and refresh the board rather than overwriting a newer change.
- Assignment must verify that the call is still unassigned and the driver is still eligible/available for the selected slot at commit time.
- Display a clear message such as “This driver/call was updated by another dispatcher. The board has been refreshed.”
- Include a lightweight activity feed for the current shift if feasible; it is deleted at shift end.
- Do not build elaborate admin/role management in V1.

## 12. Settings

Persist settings locally between shifts:
- Station/garage address.
- Default tow hookup/on-scene minutes (10).
- Default tow unload/drop-off buffer minutes (10).
- Light-service durations (T1 15, T3 12, T4 15, T5 10, T7 10).
- Wheel-lift short-tow limit for RWD/AWD/4WD (4 road miles).
- Emergency styling/threshold settings only if needed.
- Swap-savings threshold (10 minutes) when swap recommendations are implemented.

Provide editable driver and vehicle templates:
- Driver name/label.
- Vehicle number/label.
- Truck type (Flatbed, Wheel-Lift, Light Service).
- Active/archived toggle.

At shift start, choose which drivers and vehicles are working that day. A driver may be paired with a different vehicle on any shift.

## 13. Parser examples and privacy

AAA blocks share a common structure but some labels/values may vary by service. Build a label-based parser and support manual correction.

Use synthetic fixtures following the general pattern:

```text
SA-86446966 / 508106 (Dispatched)
Status: Dispatched
Subject: Breakdown Appointment
Work Type ID: Passenger Car Tow
Call Type: MEMBER
Contact ID: SAMPLE MEMBER
Member Benefit Level: Plus
Phone Number: (412) 000-0000
Street & City: 1735 N Highland Rd, Upper Saint Clair, PA 15241
Member Vehicle Name: Silver 2012 Honda Accord - PS
PTA: Wed, Dec 2, 2026 9:38 PM
```

Expected extracted fields include Call ID, Work Type/Service, Street & City, and vehicle description. Member/contact name, phone, benefit, and PTA are not retained. Create test cases where field order, spaces, punctuation, and work type labels vary. Do not include actual customer data in source fixtures.

## 14. Acceptance criteria for V1

V1 is ready for a controlled office pilot when:

1. Host can run the app locally without cloud accounts, API keys, or billing.
2. At least two other computers on the same trusted LAN can open the board and see synchronized changes.
3. Shift start lets dispatchers select drivers and vehicles independently.
4. New AAA sample blocks parse the permitted fields and discard member names/phones/benefit/timestamps.
5. T6 asks for a drop-off; light services do not require one.
6. COD can be any supported service and keeps the assigned driver occupied.
7. Driver phases and manual time buttons work and synchronize.
8. Location can be pasted as an address or coordinates, timestamped, and copied/viewed.
9. Cancellation from every phase makes the driver available at latest confirmed location and warns if location is stale.
10. Equipment eligibility matches every rule in this brief and has unit tests.
11. Recommendation ranking uses entered ETA data, equipment eligibility, current phase, queue, and workload; it never invents a Maps ETA.
12. Google Maps links open correct driving routes; ETAs are entered manually.
13. Two dispatchers attempting conflicting assignments do not silently overwrite each other.
14. Completed calls are grey/read-only until shift end and have copy-address controls.
15. End Shift & Clear Board deletes operational shift data but retains settings/templates.
16. The app is reachable only on the office LAN; no public deployment/port forwarding is configured.
17. The UI is usable at desktop/second-monitor resolution and degrades reasonably on smaller screens.
18. Tests, typecheck, and lint pass; README documents startup, LAN access, firewall, and reset behavior.

## 15. Implementation order

1. Project scaffold, shared domain types, and dark dashboard shell with mock data.
2. Settings, reusable driver/vehicle templates, shift start, and temporary shift model.
3. AAA parser, synthetic fixtures, privacy/discard tests, call preview and call pool.
4. Driver lifecycle, phase timers, manual adjustment buttons, location update, cancel/complete, completed cards.
5. Local SQLite persistence and Socket.IO synchronization, conflict/version handling.
6. Google Maps website links and manual ETA/distance entry.
7. Equipment eligibility and transparent recommendation calculations.
8. Queue insertion and emergency handling.
9. Optional advanced swaps/detours after core acceptance tests.
10. LAN hardening, Windows run instructions, pilot checklist, final verification.

Do not build all stages in one giant pass. Follow `CODEX_PHASE_PROMPTS.md` and test each stage before proceeding.
