import { z } from "zod";

const templateName = z.string().trim().min(1).max(80);
const identifier = z.string().trim().min(1).max(100);

export const settingsInputSchema = z.object({
  stationAddress: z.string().trim().max(200),
  towHookupMinutes: z.number().int().min(1).max(240),
  towUnloadMinutes: z.number().int().min(1).max(240),
  t1Minutes: z.number().int().min(1).max(240),
  t3Minutes: z.number().int().min(1).max(240),
  t4Minutes: z.number().int().min(1).max(240),
  t5Minutes: z.number().int().min(1).max(240),
  t7Minutes: z.number().int().min(1).max(240),
  wheelLiftShortTowMiles: z.number().min(0).max(1000),
  swapSuggestionThresholdMinutes: z.number().int().min(0).max(240),
});

export const createDriverSchema = z.object({ name: templateName });
export const updateDriverSchema = z.object({ name: templateName, isActive: z.boolean() });
export const createVehicleSchema = z.object({
  label: templateName,
  truckType: z.enum(["Flatbed", "Wheel-Lift", "Light Service"]),
});
export const updateVehicleSchema = createVehicleSchema.extend({ isActive: z.boolean() });

export const assignmentSchema = z.object({ driverId: identifier, vehicleId: identifier });
export const startShiftSchema = z.object({ assignments: z.array(assignmentSchema).min(1).max(100) });
export const updateRosterSchema = startShiftSchema.extend({
  expectedRevision: z.number().int().min(1),
});

export type SettingsInput = z.infer<typeof settingsInputSchema>;
export type CreateDriverInput = z.infer<typeof createDriverSchema>;
export type UpdateDriverInput = z.infer<typeof updateDriverSchema>;
export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;
export type UpdateVehicleInput = z.infer<typeof updateVehicleSchema>;
export type Assignment = z.infer<typeof assignmentSchema>;
export type StartShiftInput = z.infer<typeof startShiftSchema>;
export type UpdateRosterInput = z.infer<typeof updateRosterSchema>;
