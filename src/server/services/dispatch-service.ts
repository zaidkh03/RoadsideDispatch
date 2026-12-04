import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import type {
  CurrentShift,
  DispatchState,
  DriverTemplate,
  GeneralSettings,
  ShiftRosterMember,
  VehicleTemplate,
} from "../../shared/domain/dispatch.js";
import type { CallRecord } from "../../shared/domain/calls.js";
import type {
  Assignment,
  CreateDriverInput,
  CreateVehicleInput,
  SettingsInput,
  UpdateDriverInput,
  UpdateRosterInput,
  UpdateVehicleInput,
} from "../../shared/schemas/dispatch.js";
import type { CreateCallInput } from "../../shared/schemas/calls.js";

interface SettingsRow {
  station_address: string;
  tow_hookup_minutes: number;
  tow_unload_minutes: number;
  t1_minutes: number;
  t3_minutes: number;
  t4_minutes: number;
  t5_minutes: number;
  t7_minutes: number;
  wheel_lift_short_tow_miles: number;
  swap_suggestion_threshold_minutes: number;
  updated_at: string;
}

interface DriverRow {
  id: string;
  name: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface VehicleRow {
  id: string;
  label: string;
  truck_type: VehicleTemplate["truckType"];
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface ShiftRow {
  id: string;
  started_at: string;
  revision: number;
  driver_id: string;
  driver_name: string;
  vehicle_id: string;
  vehicle_label: string;
  truck_type: VehicleTemplate["truckType"];
  assigned_at: string;
}

interface CallRow {
  id: string;
  shift_id: string;
  external_call_id: string | null;
  source: CallRecord["source"];
  work_type: string | null;
  service_code: CallRecord["serviceCode"];
  service_type: string;
  pickup_address: string;
  dropoff_address: string | null;
  vehicle_description: string | null;
  drivetrain: CallRecord["drivetrain"];
  emergency: number;
  tight_clearance: number;
  highway: number;
  notes: string;
  created_at: string;
  status: "Unassigned";
}

export class DispatchServiceError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "DispatchServiceError";
  }
}

export class DispatchService {
  constructor(private readonly database: Database.Database) {}

  getState(): DispatchState {
    return {
      settings: this.getSettings(),
      drivers: this.getDrivers(),
      vehicles: this.getVehicles(),
      currentShift: this.getCurrentShift(),
      calls: this.getCalls(),
    };
  }

  getCalls(): CallRecord[] {
    const rows = this.database.prepare(`
      SELECT c.* FROM calls c
      JOIN shifts s ON s.id = c.shift_id
      WHERE s.is_active = 1
      ORDER BY c.created_at, c.id
    `).all() as CallRow[];
    return rows.map(mapCall);
  }

  createCall(input: CreateCallInput): CallRecord {
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const transaction = this.database.transaction(() => {
      const shift = this.database.prepare("SELECT id FROM shifts WHERE is_active = 1").get() as { id: string } | undefined;
      if (!shift) throw new DispatchServiceError(409, "Start a shift before adding a call");
      if (input.externalCallId) {
        const duplicate = this.database.prepare(
          "SELECT 1 FROM calls WHERE shift_id = ? AND external_call_id = ? COLLATE NOCASE",
        ).get(shift.id, input.externalCallId);
        if (duplicate) throw new DispatchServiceError(409, "A call with this ID already exists in the active shift");
      }
      this.database.prepare(`
        INSERT INTO calls (
          id, shift_id, external_call_id, source, work_type, service_code, service_type,
          pickup_address, dropoff_address, vehicle_description, drivetrain,
          emergency, tight_clearance, highway, notes, created_at, status
        ) VALUES (
          @id, @shiftId, @externalCallId, @source, @workType, @serviceCode, @serviceType,
          @pickupAddress, @dropoffAddress, @vehicleDescription, @drivetrain,
          @emergency, @tightClearance, @highway, @notes, @createdAt, 'Unassigned'
        )
      `).run({
        id,
        shiftId: shift.id,
        ...input,
        emergency: input.emergency ? 1 : 0,
        tightClearance: input.tightClearance ? 1 : 0,
        highway: input.highway ? 1 : 0,
        createdAt,
      });
    });
    transaction.immediate();
    return this.getCall(id);
  }

  getSettings(): GeneralSettings {
    const row = this.database.prepare("SELECT * FROM app_settings WHERE id = 1").get() as SettingsRow | undefined;
    if (!row) throw new Error("Settings row is missing");
    return {
      stationAddress: row.station_address,
      towHookupMinutes: row.tow_hookup_minutes,
      towUnloadMinutes: row.tow_unload_minutes,
      t1Minutes: row.t1_minutes,
      t3Minutes: row.t3_minutes,
      t4Minutes: row.t4_minutes,
      t5Minutes: row.t5_minutes,
      t7Minutes: row.t7_minutes,
      wheelLiftShortTowMiles: row.wheel_lift_short_tow_miles,
      swapSuggestionThresholdMinutes: row.swap_suggestion_threshold_minutes,
      updatedAt: row.updated_at,
    };
  }

  updateSettings(input: SettingsInput): GeneralSettings {
    const update = this.database.prepare(`
      UPDATE app_settings SET station_address = @stationAddress,
        tow_hookup_minutes = @towHookupMinutes, tow_unload_minutes = @towUnloadMinutes,
        t1_minutes = @t1Minutes, t3_minutes = @t3Minutes, t4_minutes = @t4Minutes,
        t5_minutes = @t5Minutes, t7_minutes = @t7Minutes,
        wheel_lift_short_tow_miles = @wheelLiftShortTowMiles,
        swap_suggestion_threshold_minutes = @swapSuggestionThresholdMinutes,
        updated_at = @updatedAt WHERE id = 1
    `);
    update.run({ ...input, updatedAt: new Date().toISOString() });
    return this.getSettings();
  }

  getDrivers(): DriverTemplate[] {
    const rows = this.database.prepare(`
      SELECT * FROM driver_templates ORDER BY is_active DESC, name COLLATE NOCASE, id
    `).all() as DriverRow[];
    return rows.map(mapDriver);
  }

  createDriver(input: CreateDriverInput): DriverTemplate {
    const id = randomUUID();
    const now = new Date().toISOString();
    this.database.prepare(`
      INSERT INTO driver_templates (id, name, is_active, created_at, updated_at)
      VALUES (?, ?, 1, ?, ?)
    `).run(id, input.name, now, now);
    return this.getDriver(id);
  }

  updateDriver(id: string, input: UpdateDriverInput): DriverTemplate {
    const result = this.database.prepare(`
      UPDATE driver_templates SET name = ?, is_active = ?, updated_at = ? WHERE id = ?
    `).run(input.name, input.isActive ? 1 : 0, new Date().toISOString(), id);
    if (result.changes === 0) throw new DispatchServiceError(404, "Driver template not found");
    return this.getDriver(id);
  }

  getVehicles(): VehicleTemplate[] {
    const rows = this.database.prepare(`
      SELECT * FROM vehicle_templates ORDER BY is_active DESC, label COLLATE NOCASE, id
    `).all() as VehicleRow[];
    return rows.map(mapVehicle);
  }

  createVehicle(input: CreateVehicleInput): VehicleTemplate {
    const id = randomUUID();
    const now = new Date().toISOString();
    this.database.prepare(`
      INSERT INTO vehicle_templates (id, label, truck_type, is_active, created_at, updated_at)
      VALUES (?, ?, ?, 1, ?, ?)
    `).run(id, input.label, input.truckType, now, now);
    return this.getVehicle(id);
  }

  updateVehicle(id: string, input: UpdateVehicleInput): VehicleTemplate {
    const result = this.database.prepare(`
      UPDATE vehicle_templates SET label = ?, truck_type = ?, is_active = ?, updated_at = ? WHERE id = ?
    `).run(input.label, input.truckType, input.isActive ? 1 : 0, new Date().toISOString(), id);
    if (result.changes === 0) throw new DispatchServiceError(404, "Vehicle template not found");
    return this.getVehicle(id);
  }

  startShift(assignments: Assignment[]): CurrentShift {
    ensureUniqueAssignments(assignments);
    const shiftId = randomUUID();
    const transaction = this.database.transaction(() => {
      if (this.database.prepare("SELECT 1 FROM shifts WHERE is_active = 1").get()) {
        throw new DispatchServiceError(409, "A shift is already active");
      }
      this.validateAssignments(assignments, new Map(), false);
      const startedAt = new Date().toISOString();
      this.database.prepare("INSERT INTO shifts (id, started_at) VALUES (?, ?)").run(shiftId, startedAt);
      this.insertAssignments(shiftId, assignments);
    });
    transaction.immediate();
    const shift = this.getCurrentShift();
    if (!shift) throw new Error("Started shift could not be loaded");
    return shift;
  }

  updateShiftRoster(shiftId: string, input: UpdateRosterInput): CurrentShift {
    ensureUniqueAssignments(input.assignments);
    const transaction = this.database.transaction(() => {
      const current = this.database.prepare(`
        SELECT id, revision FROM shifts WHERE id = ? AND is_active = 1
      `).get(shiftId) as { id: string; revision: number } | undefined;
      if (!current) throw new DispatchServiceError(404, "Active shift not found");
      if (current.revision !== input.expectedRevision) {
        throw new DispatchServiceError(409, "The shift roster changed. Refresh and try again.");
      }

      const existingRows = this.database.prepare(`
        SELECT driver_id, vehicle_id FROM shift_assignments WHERE shift_id = ?
      `).all(shiftId) as { driver_id: string; vehicle_id: string }[];
      const existing = new Map(existingRows.map((row) => [row.driver_id, row.vehicle_id]));
      this.validateAssignments(input.assignments, existing, true);

      this.database.prepare("DELETE FROM shift_assignments WHERE shift_id = ?").run(shiftId);
      this.insertAssignments(shiftId, input.assignments);
      const result = this.database.prepare(`
        UPDATE shifts SET revision = revision + 1 WHERE id = ? AND revision = ? AND is_active = 1
      `).run(shiftId, input.expectedRevision);
      if (result.changes !== 1) throw new DispatchServiceError(409, "The shift roster changed. Refresh and try again.");
    });
    transaction.immediate();
    const shift = this.getCurrentShift();
    if (!shift) throw new DispatchServiceError(404, "Active shift not found");
    return shift;
  }

  getCurrentShift(): CurrentShift | null {
    const rows = this.database.prepare(`
      SELECT s.id, s.started_at, s.revision,
        a.driver_id, d.name AS driver_name,
        a.vehicle_id, v.label AS vehicle_label, v.truck_type, a.assigned_at
      FROM shifts s
      JOIN shift_assignments a ON a.shift_id = s.id
      JOIN driver_templates d ON d.id = a.driver_id
      JOIN vehicle_templates v ON v.id = a.vehicle_id
      WHERE s.is_active = 1
      ORDER BY d.name COLLATE NOCASE, a.driver_id
    `).all() as ShiftRow[];
    if (rows.length === 0) return null;
    const first = rows[0];
    return {
      id: first.id,
      startedAt: first.started_at,
      revision: first.revision,
      assignments: rows.map((row): ShiftRosterMember => ({
        driverId: row.driver_id,
        driverName: row.driver_name,
        vehicleId: row.vehicle_id,
        vehicleLabel: row.vehicle_label,
        truckType: row.truck_type,
        assignedAt: row.assigned_at,
      })),
    };
  }

  private getDriver(id: string): DriverTemplate {
    const row = this.database.prepare("SELECT * FROM driver_templates WHERE id = ?").get(id) as DriverRow | undefined;
    if (!row) throw new DispatchServiceError(404, "Driver template not found");
    return mapDriver(row);
  }

  private getVehicle(id: string): VehicleTemplate {
    const row = this.database.prepare("SELECT * FROM vehicle_templates WHERE id = ?").get(id) as VehicleRow | undefined;
    if (!row) throw new DispatchServiceError(404, "Vehicle template not found");
    return mapVehicle(row);
  }

  private getCall(id: string): CallRecord {
    const row = this.database.prepare("SELECT * FROM calls WHERE id = ?").get(id) as CallRow | undefined;
    if (!row) throw new DispatchServiceError(404, "Call not found");
    return mapCall(row);
  }

  private validateAssignments(assignments: Assignment[], existing: Map<string, string>, allowExistingInactive: boolean): void {
    for (const assignment of assignments) {
      const driver = this.database.prepare("SELECT is_active FROM driver_templates WHERE id = ?").get(assignment.driverId) as { is_active: number } | undefined;
      if (!driver || (driver.is_active !== 1 && (!allowExistingInactive || !existing.has(assignment.driverId)))) {
        throw new DispatchServiceError(400, "Select an active driver template");
      }
      const vehicle = this.database.prepare("SELECT is_active FROM vehicle_templates WHERE id = ?").get(assignment.vehicleId) as { is_active: number } | undefined;
      const keepingExistingInactive = allowExistingInactive && existing.get(assignment.driverId) === assignment.vehicleId;
      if (!vehicle || (vehicle.is_active !== 1 && !keepingExistingInactive)) {
        throw new DispatchServiceError(400, "Select an available vehicle template");
      }
    }
  }

  private insertAssignments(shiftId: string, assignments: Assignment[]): void {
    const insert = this.database.prepare(`
      INSERT INTO shift_assignments (shift_id, driver_id, vehicle_id, assigned_at) VALUES (?, ?, ?, ?)
    `);
    for (const assignment of assignments) {
      insert.run(shiftId, assignment.driverId, assignment.vehicleId, new Date().toISOString());
    }
  }
}

function ensureUniqueAssignments(assignments: Assignment[]): void {
  const drivers = new Set<string>();
  const vehicles = new Set<string>();
  for (const assignment of assignments) {
    if (drivers.has(assignment.driverId)) throw new DispatchServiceError(400, "A driver can appear only once in a shift");
    if (vehicles.has(assignment.vehicleId)) throw new DispatchServiceError(400, "A vehicle can be assigned to only one driver");
    drivers.add(assignment.driverId);
    vehicles.add(assignment.vehicleId);
  }
}

function mapDriver(row: DriverRow): DriverTemplate {
  return { id: row.id, name: row.name, isActive: row.is_active === 1, createdAt: row.created_at, updatedAt: row.updated_at };
}

function mapVehicle(row: VehicleRow): VehicleTemplate {
  return {
    id: row.id,
    label: row.label,
    truckType: row.truck_type,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCall(row: CallRow): CallRecord {
  return {
    id: row.id,
    shiftId: row.shift_id,
    externalCallId: row.external_call_id,
    source: row.source,
    workType: row.work_type,
    serviceCode: row.service_code,
    serviceType: row.service_type,
    pickupAddress: row.pickup_address,
    dropoffAddress: row.dropoff_address,
    vehicleDescription: row.vehicle_description,
    drivetrain: row.drivetrain,
    emergency: row.emergency === 1,
    tightClearance: row.tight_clearance === 1,
    highway: row.highway === 1,
    notes: row.notes,
    createdAt: row.created_at,
    status: row.status,
  };
}
