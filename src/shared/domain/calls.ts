export const SERVICE_CODES = ["T1", "T3", "T4", "T5", "T6", "T7"] as const;
export type ServiceCode = (typeof SERVICE_CODES)[number];

export const SERVICE_TYPE_BY_CODE: Record<ServiceCode, string> = {
  T1: "Flat Tire",
  T3: "Battery",
  T4: "Unknown Issue",
  T5: "Fuel",
  T6: "Tow",
  T7: "Lockout",
};

export type Drivetrain = "FWD" | "RWD" | "AWD/4WD" | "Unknown";
export type CallSource = "AAA" | "COD";

export interface ParsedPrimaryCall {
  externalCallId: string | null;
  workType: string | null;
  serviceCode: ServiceCode | null;
  serviceType: string | null;
  pickupAddress: string | null;
  vehicleDescription: string | null;
  drivetrain: Drivetrain;
  explicitEmergency: boolean;
  warnings: string[];
}

export interface CallRecord {
  id: string;
  shiftId: string;
  externalCallId: string | null;
  source: CallSource;
  workType: string | null;
  serviceCode: ServiceCode;
  serviceType: string;
  pickupAddress: string;
  dropoffAddress: string | null;
  vehicleDescription: string | null;
  drivetrain: Drivetrain;
  emergency: boolean;
  tightClearance: boolean;
  highway: boolean;
  notes: string;
  createdAt: string;
  status: "Unassigned";
}
