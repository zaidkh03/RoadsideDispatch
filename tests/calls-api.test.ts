import type Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { CreateCallInput } from "../src/shared/schemas/calls.js";
import { parsePrimaryAaaBlock } from "../src/shared/domain/aaa-parser.js";
import { createApp } from "../src/server/app.js";
import { createDatabase } from "../src/server/db/database.js";
import { SYNTHETIC_PRIVACY_CANARIES } from "./fixtures/aaa-blocks.js";

const baseCall: CreateCallInput = {
  externalCallId: "SYN-CALL-001",
  source: "AAA",
  workType: "Battery Service",
  serviceCode: "T3",
  serviceType: "Battery",
  pickupAddress: "100 Test Way, Sample City",
  dropoffAddress: null,
  vehicleDescription: "Synthetic Sedan",
  drivetrain: "Unknown",
  emergency: false,
  tightClearance: false,
  highway: false,
  notes: "Synthetic operational note",
};

describe("current shift call API", () => {
  let database: Database.Database;
  let committedChanges: number;

  beforeEach(() => {
    database = createDatabase(":memory:");
    committedChanges = 0;
  });

  afterEach(() => database.close());

  const app = () => createApp({ database, onCommittedChange: () => { committedChanges += 1; } });
  const startShift = () => request(app()).post("/api/shifts").send({ assignments: [
    { driverId: "demo-driver-01", vehicleId: "demo-vehicle-fb-01" },
  ] }).expect(201);

  it("rejects calls until a shift is active", async () => {
    await request(app()).post("/api/calls").send(baseCall).expect(409);
    expect(committedChanges).toBe(0);
  });

  it("stores only allowlisted fields and rejects raw text payloads", async () => {
    const rawPaste = `Call ID: SYN-PRIVACY-01\nWork Type ID: Flat Tire\nStreet & City: 100 Test Way, Sample City\nMember Name: ${SYNTHETIC_PRIVACY_CANARIES[0]}\nMember Phone: ${SYNTHETIC_PRIVACY_CANARIES[1]}\nBenefit Level: ${SYNTHETIC_PRIVACY_CANARIES[2]}\nPTA: ${SYNTHETIC_PRIVACY_CANARIES[3]}\nContact ID: ${SYNTHETIC_PRIVACY_CANARIES[4]}`;
    const parsed = parsePrimaryAaaBlock(rawPaste);
    const spies = [vi.spyOn(console, "log"), vi.spyOn(console, "info"), vi.spyOn(console, "warn"), vi.spyOn(console, "error")];
    try {
      await startShift();
      const response = await request(app()).post("/api/calls").send({
        ...baseCall,
        externalCallId: parsed.externalCallId,
        workType: parsed.workType,
        serviceCode: "T1",
        serviceType: "Flat Tire",
        drivetrain: parsed.drivetrain,
        rawText: rawPaste,
      }).expect(400);
      expect(response.body).not.toHaveProperty("rawText");

      const accepted = await request(app()).post("/api/calls").send({
        ...baseCall,
        externalCallId: parsed.externalCallId,
        workType: parsed.workType,
        serviceCode: "T1",
        serviceType: "Flat Tire",
        drivetrain: parsed.drivetrain,
      }).expect(201);
      const columns = database.prepare("PRAGMA table_info(calls)").all() as Array<{ name: string }>;
      const row = database.prepare("SELECT * FROM calls WHERE id = ?").get(accepted.body.id) as Record<string, unknown>;
      const responseText = JSON.stringify(accepted.body);
      const recordText = JSON.stringify(row);

      expect(columns.map((column) => column.name)).toEqual([
        "id", "shift_id", "external_call_id", "source", "work_type", "service_code", "service_type",
        "pickup_address", "dropoff_address", "vehicle_description", "drivetrain", "emergency",
        "tight_clearance", "highway", "notes", "created_at", "status",
      ]);
      for (const canary of SYNTHETIC_PRIVACY_CANARIES) {
        expect(JSON.stringify(parsed)).not.toContain(canary);
        expect(responseText).not.toContain(canary);
        expect(recordText).not.toContain(canary);
        expect(spies.flatMap((spy) => spy.mock.calls.flat()).join(" ")).not.toContain(canary);
      }
      expect(recordText).not.toContain(rawPaste);
      expect(responseText).not.toContain(rawPaste);
      expect(committedChanges).toBe(2);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("rejects duplicate IDs (case-insensitively) in one active shift", async () => {
    await startShift();
    await request(app()).post("/api/calls").send(baseCall).expect(201);
    await request(app()).post("/api/calls").send({ ...baseCall, externalCallId: "syn-call-001" }).expect(409);
    expect((await request(app()).get("/api/state")).body.calls).toHaveLength(1);
    expect(committedChanges).toBe(2);
  });

  it("requires pickup and drop-off for T6 and disallows drop-off for other services", async () => {
    await startShift();
    await request(app()).post("/api/calls").send({
      ...baseCall, serviceCode: "T6", serviceType: "Tow", dropoffAddress: null,
    }).expect(400);
    await request(app()).post("/api/calls").send({
      ...baseCall, serviceCode: "T6", serviceType: "Tow", pickupAddress: "", dropoffAddress: "800 Test Avenue, Sample City",
    }).expect(400);
    await request(app()).post("/api/calls").send({
      ...baseCall, dropoffAddress: "800 Test Avenue, Sample City",
    }).expect(400);
    const tow = await request(app()).post("/api/calls").send({
      ...baseCall, externalCallId: "SYN-TOW-001", serviceCode: "T6", serviceType: "Tow",
      source: "COD", dropoffAddress: "800 Test Avenue, Sample City",
    }).expect(201);
    expect(tow.body).toMatchObject({ source: "COD", serviceCode: "T6", serviceType: "Tow", status: "Unassigned" });
    expect(committedChanges).toBe(2);
  });

  it("accepts COD with a real service and manual service/drivetrain/emergency corrections", async () => {
    await startShift();
    const parsedRedCall = parsePrimaryAaaBlock(`
      Call ID: SYN-RED-OVERRIDE
      Work Type ID: Battery Service
      Street & City: 100 Test Way, Sample City
      Priority: Red
    `);
    expect(parsedRedCall.explicitEmergency).toBe(true);
    const response = await request(app()).post("/api/calls").send({
      ...baseCall,
      externalCallId: parsedRedCall.externalCallId,
      source: "COD",
      serviceCode: "T7",
      serviceType: "Lockout",
      drivetrain: "AWD/4WD",
      emergency: false,
    }).expect(201);

    expect(response.body).toMatchObject({
      source: "COD", serviceCode: "T7", serviceType: "Lockout", drivetrain: "AWD/4WD", emergency: false,
    });
    const manualEmergency = await request(app()).post("/api/calls").send({
      ...baseCall, externalCallId: "SYN-MANUAL-RED", emergency: true,
    }).expect(201);
    expect(manualEmergency.body.emergency).toBe(true);
  });
});
