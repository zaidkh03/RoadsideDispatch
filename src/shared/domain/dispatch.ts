/** Minimal typed contracts used by the Stage 1 shell. Operational domain rules come later. */
export type ConnectionStatus = "connecting" | "online" | "offline";

export interface HealthResponse {
  status: "ok";
  service: "roadside-dispatch";
  mode: "development" | "production";
}

export interface MockDriverLane {
  id: string;
  label: string;
  vehicle: string;
  truckType: "Flatbed" | "Wheel-Lift" | "Light Service";
  status: "Available" | "Busy";
  locationLabel: string;
}

export interface MockRecommendation {
  id: string;
  rank: number;
  callLabel: string;
  summary: string;
  state: "Provisional mock";
}
