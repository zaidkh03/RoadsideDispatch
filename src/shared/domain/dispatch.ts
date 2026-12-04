import type { SettingsInput } from "../schemas/dispatch.js";
import type { CallRecord } from "./calls.js";

export type ConnectionStatus = "connecting" | "online" | "offline";
export type TruckType = "Flatbed" | "Wheel-Lift" | "Light Service";

export interface HealthResponse {
  status: "ok";
  service: "roadside-dispatch";
  mode: "development" | "production";
}

export interface GeneralSettings extends SettingsInput {
  updatedAt: string;
}

export interface DriverTemplate {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleTemplate {
  id: string;
  label: string;
  truckType: TruckType;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentInput {
  driverId: string;
  vehicleId: string;
}

export interface ShiftRosterMember extends AssignmentInput {
  driverName: string;
  vehicleLabel: string;
  truckType: TruckType;
  assignedAt: string;
}

export interface CurrentShift {
  id: string;
  startedAt: string;
  revision: number;
  assignments: ShiftRosterMember[];
}

export interface DispatchState {
  settings: GeneralSettings;
  drivers: DriverTemplate[];
  vehicles: VehicleTemplate[];
  currentShift: CurrentShift | null;
  calls: CallRecord[];
}
