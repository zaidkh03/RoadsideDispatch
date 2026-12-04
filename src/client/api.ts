import type {
  CurrentShift,
  DispatchState,
  DriverTemplate,
  GeneralSettings,
  VehicleTemplate,
} from "../shared/domain/dispatch.js";
import type {
  Assignment,
  CreateDriverInput,
  CreateVehicleInput,
  SettingsInput,
  UpdateDriverInput,
  UpdateRosterInput,
  UpdateVehicleInput,
} from "../shared/schemas/dispatch.js";
import type { CreateCallInput } from "../shared/schemas/calls.js";
import type { CallRecord } from "../shared/domain/calls.js";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(body.error ?? `Request failed (${response.status})`);
  return body as T;
}

function json(method: string, body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) };
}

export const dispatchApi = {
  loadState: () => request<DispatchState>("/api/state"),
  createCall: (input: CreateCallInput) => request<CallRecord>("/api/calls", json("POST", input)),
  saveSettings: (settings: SettingsInput) => request<GeneralSettings>("/api/settings", json("PUT", settings)),
  createDriver: (input: CreateDriverInput) => request<DriverTemplate>("/api/drivers", json("POST", input)),
  updateDriver: (id: string, input: UpdateDriverInput) => request<DriverTemplate>(`/api/drivers/${encodeURIComponent(id)}`, json("PUT", input)),
  createVehicle: (input: CreateVehicleInput) => request<VehicleTemplate>("/api/vehicles", json("POST", input)),
  updateVehicle: (id: string, input: UpdateVehicleInput) => request<VehicleTemplate>(`/api/vehicles/${encodeURIComponent(id)}`, json("PUT", input)),
  startShift: (assignments: Assignment[]) => request<CurrentShift>("/api/shifts", json("POST", { assignments })),
  updateRoster: (id: string, input: UpdateRosterInput) => request<CurrentShift>(`/api/shifts/${encodeURIComponent(id)}/assignments`, json("PUT", input)),
};
