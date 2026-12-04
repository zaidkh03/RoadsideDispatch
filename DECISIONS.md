# Confirmed Product Decisions — Roadside Dispatch Board V1

These decisions are based on the requirements confirmed in the project discussion. Do not silently replace them with the earlier Firebase/Vercel/cloud architecture.

## Hosting and cost

1. V1 runs locally on one host computer in the office.
2. Other dispatchers access it from browsers over the same trusted office LAN.
3. No Vercel deployment, Firebase, Google Cloud project, Google Maps Platform API, paid API, domain, subscription, or external database is part of V1.
4. The application must not request billing credentials or make paid network API calls.
5. GitHub Free may be used for a private source repository; source code only, not operational data.

## Routing

1. Use ordinary Google Maps website direction links, not the Google Maps Platform API.
2. Dispatchers manually inspect current traffic and enter the shown ETA and, when useful, road distance.
3. The app must identify these as dispatcher-entered values, with the time entered and the dispatcher who entered it if available.
4. Do not fabricate automatic ETAs or road distances. Missing or stale route values must be visible.
5. Manual location updates can be entered from the existing driver-tracking tool (the user referred to Zoner) by pasting an address or coordinates. No integration with that tool is assumed.

## Access and users

1. No custom application login is required for V1.
2. Anyone permitted onto the trusted office LAN can access the board. Windows Firewall/network configuration should limit access to the office private network.
3. All dispatchers have the same operational permissions. There is no admin-only dispatcher role.
4. Do not expose the server to the public internet, configure port forwarding, or use public tunnels.

## Shift and storage

1. A local SQLite database is used on the host computer.
2. Reusable settings, driver templates, and vehicle templates persist between shifts.
3. Current shift data persists locally through browser refreshes and host-app restarts.
4. Active calls, queues, assignment state, live driver state/location, and completed-call cards are temporary and are deleted by an explicit **End Shift & Clear Board** action.
5. Do not automatically clear the board just because one browser tab closes.
6. Completed calls stay dimmed/grey and read-only until shift end. They show useful call/vehicle details and copyable pickup/drop-off addresses.
7. Never store member names, member phone numbers, benefit levels, payment card details, or unnecessary customer data.

## Drivers and vehicles

1. Drivers are reusable templates (for example, name). Vehicles are reusable templates (vehicle number and truck type).
2. A driver is not permanently tied to one vehicle. At the start of each shift, the dispatcher selects the driver and the vehicle currently assigned to that driver.
3. Initial example fleet: two flatbeds, one wheel-lift, and one light-service truck. These are editable examples, not hard-coded limits.
4. Every dispatcher can add/select drivers and vehicles at shift start.

## Service codes and COD

- T1 = Flat Tire
- T3 = Battery
- T4 = Unknown Issue
- T5 = Fuel
- T6 = Tow
- T7 = Lockout
- COD = non-AAA/private job source; COD may be a tow or any supported light service.

COD is a source/type flag, not a separate service category. It occupies the driver and its time must be included in the workload. V1 is not an accounting/payment system; do not require or store COD payment amounts.

## Equipment rules

1. Flatbed can handle all listed service types and all drivetrains, subject to physical clearance. A tight-clearance/garage flag disqualifies a flatbed.
2. Wheel-lift can handle light-service calls and appropriate towing calls.
3. FWD is acceptable for wheel-lift towing over long distances, subject to route/vehicle/site constraints.
4. RWD, AWD, and 4WD towing by wheel-lift are only eligible for a short tow up to a configurable limit (default 4 miles) and only when the route does not involve highway travel.
5. If the route exceeds the configured short-tow distance or includes highway travel for RWD/AWD/4WD, wheel-lift is disqualified; a suitable flatbed is preferred.
6. Unknown drivetrain must not be silently assumed safe. Show a warning and ask the dispatcher to verify or manually select the drivetrain.
7. Light-service trucks perform light calls only and are disqualified from T6 towing.
8. When ETA is comparable for a light call, prefer a light-service truck to preserve tow-truck availability. This is a preference, not a hard rule.
9. The dispatcher may override a classification only with a visible warning/reason; hard safety restrictions must not be bypassed silently.

## Location and cancellation

1. Store the driver's last confirmed location, its source, and its timestamp.
2. The dispatcher can paste an address or GPS coordinates from the tracking tool and mark it as the driver's current/last known location.
3. Do not estimate a precise mid-route position from half the route distance or elapsed time. Road position is not linear or reliable.
4. If a call is cancelled/no-show at any phase, release the driver and use the latest confirmed location. If the latest known location is stale, show a warning and prompt for a new location update.
5. Do not reset the driver to the garage or previous drop-off after a cancellation unless that is actually the last confirmed location.
6. If no location update exists, use the best known fallback (current phase location, last completed drop-off, or station) and label it as an estimate/assumption.

## Call workflow

1. The parser accepts the common raw AAA text block for pickup/service and a second raw block for tow drop-off.
2. Extract Call ID, service/work type, pickup address, vehicle description, and any explicit emergency marker. Extract drop-off address from the second block for T6.
3. Discard member/contact name, phone, benefit level, timestamps, and unrelated content.
4. Allow editing all useful parsed fields before adding/analyzing the call.
5. A Red/Emergency call may be detected from an explicit text marker when available; the dispatcher can always set/clear an Emergency toggle manually.
6. T6 requires pickup and drop-off. Light services use a single service address.

## Driver/job lifecycle

- Available at station/last confirmed location
- En Route to Pickup/Service
- On Scene
- En Route to Drop-off (T6)
- Completed
- Canceled/No-Show

Provide manual controls: +5m, +10m, +15m, -5m; Mark On Scene; Mark Loaded/To Drop-off for tow; Complete Now; Cancel/No-Show; update last known location; return to station (explicit dispatcher action only).

Default durations (editable in settings):
- Tow hookup/on-scene: 10 minutes
- Tow unload/drop-off buffer: 10 minutes
- T1 Flat Tire: 15 minutes
- T3 Battery: 12 minutes
- T4 Unknown: 15 minutes
- T5 Fuel: 10 minutes
- T7 Lockout: 10 minutes

## Recommendations

1. The primary ranking factor is the shortest dispatcher-confirmed predicted time to reach the member among equipment-eligible drivers.
2. Include current phase, remaining work, queue position, and route values when estimating driver availability.
3. Show the route ETA/distance inputs, the calculation, and the reason for each recommendation.
4. Never assign automatically. A dispatcher explicitly confirms assignment.
5. For emergency calls, evaluate eligible drivers and explain any proposed preemption/diversion and its impact on existing work. The dispatcher decides.
6. Missing route input means the recommendation is provisional or route-check-required, not a fabricated number.
7. Advanced insertion, mid-tow detours, and cross-driver swaps may be implemented in later stages, but their options must be clearly labelled as estimates based on manual route data.

## Concurrent dispatchers

1. Multiple browsers must share one live board.
2. Use server-side database transactions and record revisions/version checks for assignments and queue edits.
3. If two dispatchers act on stale board state, reject or reconcile the conflicting update and refresh the client. Do not silently overwrite another dispatcher’s assignment.
4. Record a lightweight current-shift activity log (dispatcher/browser label if configured, action, timestamp) for conflict visibility. Delete it at shift end.
