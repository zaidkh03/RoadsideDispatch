import { z } from "zod";
import { SERVICE_CODES, SERVICE_TYPE_BY_CODE } from "../domain/calls.js";

const optionalText = (max: number) => z.preprocess(
  (value) => typeof value === "string" && value.trim() === "" ? null : value,
  z.string().trim().max(max).nullable(),
);

export const createCallSchema = z.object({
  externalCallId: optionalText(80),
  source: z.enum(["AAA", "COD"]),
  workType: optionalText(120),
  serviceCode: z.enum(SERVICE_CODES),
  serviceType: z.string().trim().min(1).max(40),
  pickupAddress: z.string().trim().min(1).max(300),
  dropoffAddress: optionalText(300),
  vehicleDescription: optionalText(160),
  drivetrain: z.enum(["FWD", "RWD", "AWD/4WD", "Unknown"]),
  emergency: z.boolean(),
  tightClearance: z.boolean(),
  highway: z.boolean(),
  notes: z.string().trim().max(1000),
}).strict().superRefine((call, context) => {
  if (call.serviceType !== SERVICE_TYPE_BY_CODE[call.serviceCode]) {
    context.addIssue({ code: "custom", path: ["serviceType"], message: "Service type must match the selected service code" });
  }
  if (call.serviceCode === "T6" && !call.dropoffAddress) {
    context.addIssue({ code: "custom", path: ["dropoffAddress"], message: "T6 tow calls need a drop-off address" });
  }
  if (call.serviceCode !== "T6" && call.dropoffAddress) {
    context.addIssue({ code: "custom", path: ["dropoffAddress"], message: "Drop-off is only used for T6 tow calls" });
  }
});

export type CreateCallInput = z.infer<typeof createCallSchema>;
