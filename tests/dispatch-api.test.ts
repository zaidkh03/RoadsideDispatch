import type Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/server/app.js";
import { createDatabase } from "../src/server/db/database.js";

const driverOne = "demo-driver-01";
const driverTwo = "demo-driver-02";
const vehicleOne = "demo-vehicle-fb-01";
const vehicleTwo = "demo-vehicle-fb-02";
const vehicleThree = "demo-vehicle-wl-01";

describe("settings, templates, and shift API", () => {
  let database: Database.Database;
  let changeEvents: number;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    database = createDatabase(":memory:");
    changeEvents = 0;
    app = createApp({ database, onCommittedChange: () => { changeEvents += 1; } });
  });

  afterEach(() => database.close());

  it("loads the requested default settings and editable synthetic templates", async () => {
    const response = await request(app).get("/api/state").expect(200);

    expect(response.body.settings).toMatchObject({
      towHookupMinutes: 10,
      towUnloadMinutes: 10,
      t1Minutes: 15,
      t3Minutes: 12,
      t4Minutes: 15,
      t5Minutes: 10,
      t7Minutes: 10,
      wheelLiftShortTowMiles: 4,
      swapSuggestionThresholdMinutes: 10,
    });
    expect(response.body.drivers).toHaveLength(4);
    expect(response.body.vehicles.map((vehicle: { truckType: string }) => vehicle.truckType)).toEqual([
      "Flatbed", "Flatbed", "Light Service", "Wheel-Lift",
    ]);
    expect(response.body.currentShift).toBeNull();
  });

  it("validates and saves configurable settings", async () => {
    const settings = {
      stationAddress: "Demo Station, Sample City",
      towHookupMinutes: 11,
      towUnloadMinutes: 9,
      t1Minutes: 16,
      t3Minutes: 13,
      t4Minutes: 14,
      t5Minutes: 8,
      t7Minutes: 12,
      wheelLiftShortTowMiles: 3.5,
      swapSuggestionThresholdMinutes: 8,
    };
    await request(app).put("/api/settings").send(settings).expect(200);
    const loaded = await request(app).get("/api/state").expect(200);

    expect(loaded.body.settings).toMatchObject(settings);
    expect(changeEvents).toBe(1);
    await request(app).put("/api/settings").send({ ...settings, t3Minutes: -1 }).expect(400);
    expect(changeEvents).toBe(1);
  });

  it("creates, edits, and disables independent driver and vehicle templates", async () => {
    const driver = await request(app).post("/api/drivers").send({ name: "Synthetic Driver" }).expect(201);
    const editedDriver = await request(app).put(`/api/drivers/${driver.body.id}`).send({
      name: "Synthetic Driver Two", isActive: false,
    }).expect(200);
    expect(editedDriver.body).toMatchObject({ name: "Synthetic Driver Two", isActive: false });

    const vehicle = await request(app).post("/api/vehicles").send({ label: "UNIT-900", truckType: "Flatbed" }).expect(201);
    const editedVehicle = await request(app).put(`/api/vehicles/${vehicle.body.id}`).send({
      label: "UNIT-901", truckType: "Wheel-Lift", isActive: false,
    }).expect(200);
    expect(editedVehicle.body).toMatchObject({ label: "UNIT-901", truckType: "Wheel-Lift", isActive: false });

    await request(app).post("/api/vehicles").send({ label: "unit-901", truckType: "Flatbed" }).expect(409);
    await request(app).post("/api/drivers").send({ name: "   " }).expect(400);
  });

  it("rejects duplicate or inactive start-shift assignments", async () => {
    await request(app).post("/api/shifts").send({ assignments: [
      { driverId: driverOne, vehicleId: vehicleOne },
      { driverId: driverOne, vehicleId: vehicleTwo },
    ] }).expect(400);
    await request(app).post("/api/shifts").send({ assignments: [
      { driverId: driverOne, vehicleId: vehicleOne },
      { driverId: driverTwo, vehicleId: vehicleOne },
    ] }).expect(400);
    await request(app).post("/api/shifts").send({ assignments: [
      { driverId: "missing-driver", vehicleId: vehicleOne },
    ] }).expect(400);

    expect((await request(app).get("/api/state")).body.currentShift).toBeNull();
    expect(changeEvents).toBe(0);
  });

  it("starts a shift, supports per-shift vehicle reassignment, and rejects stale or duplicate rosters", async () => {
    const started = await request(app).post("/api/shifts").send({ assignments: [
      { driverId: driverOne, vehicleId: vehicleOne },
      { driverId: driverTwo, vehicleId: vehicleTwo },
    ] }).expect(201);
    expect(started.body.assignments).toHaveLength(2);
    expect(changeEvents).toBe(1);

    await request(app).post("/api/shifts").send({ assignments: [
      { driverId: driverOne, vehicleId: vehicleOne },
    ] }).expect(409);

    const updated = await request(app).put(`/api/shifts/${started.body.id}/assignments`).send({
      expectedRevision: 1,
      assignments: [
        { driverId: driverOne, vehicleId: vehicleTwo },
        { driverId: driverTwo, vehicleId: vehicleOne },
      ],
    }).expect(200);
    expect(updated.body.revision).toBe(2);
    expect(updated.body.assignments.map((member: { driverId: string; vehicleId: string }) => [member.driverId, member.vehicleId])).toEqual([
      [driverOne, vehicleTwo], [driverTwo, vehicleOne],
    ]);

    await request(app).put(`/api/shifts/${started.body.id}/assignments`).send({
      expectedRevision: 1,
      assignments: [{ driverId: driverOne, vehicleId: vehicleThree }],
    }).expect(409);
    await request(app).put(`/api/shifts/${started.body.id}/assignments`).send({
      expectedRevision: 2,
      assignments: [
        { driverId: driverOne, vehicleId: vehicleThree },
        { driverId: driverTwo, vehicleId: vehicleThree },
      ],
    }).expect(400);

    const afterRejectedUpdates = await request(app).get("/api/state");
    expect(afterRejectedUpdates.body.currentShift.revision).toBe(2);
    expect(changeEvents).toBe(2);
  });

  it("rolls back a roster replacement if a database constraint fails mid-transaction", async () => {
    const started = await request(app).post("/api/shifts").send({ assignments: [
      { driverId: driverOne, vehicleId: vehicleOne },
      { driverId: driverTwo, vehicleId: vehicleTwo },
    ] }).expect(201);
    database.exec(`
      CREATE TRIGGER test_reject_roster_insert BEFORE INSERT ON shift_assignments
      WHEN NEW.vehicle_id = '${vehicleThree}'
      BEGIN SELECT RAISE(ABORT, 'simulated constraint failure'); END;
    `);

    await request(app).put(`/api/shifts/${started.body.id}/assignments`).send({
      expectedRevision: 1,
      assignments: [
        { driverId: driverOne, vehicleId: vehicleThree },
        { driverId: driverTwo, vehicleId: vehicleOne },
      ],
    }).expect(409);

    const afterRollback = await request(app).get("/api/state");
    expect(afterRollback.body.currentShift.revision).toBe(1);
    expect(afterRollback.body.currentShift.assignments.map((member: { driverId: string; vehicleId: string }) => [member.driverId, member.vehicleId])).toEqual([
      [driverOne, vehicleOne], [driverTwo, vehicleTwo],
    ]);
    expect(changeEvents).toBe(1);
  });
});
