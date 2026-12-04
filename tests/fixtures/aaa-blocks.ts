import type { ServiceCode } from "../../src/shared/domain/calls.js";

const serviceCases: Array<{ code: ServiceCode; description: string; block: string }> = [
  { code: "T1", description: "Flat Tire", block: "Call ID: SYN-T1\nWork Type ID: Flat Tire" },
  { code: "T3", description: "Battery Service", block: "Call ID: SYN-T3\nWork Type ID: Battery Service" },
  { code: "T4", description: "Unknown Issue", block: "Call ID: SYN-T4\nWork Type ID: Unknown Issue" },
  { code: "T5", description: "Fuel Delivery", block: "Call ID: SYN-T5\nWork Type ID: Fuel Delivery" },
  { code: "T6", description: "Tow Service", block: "Call ID: SYN-T6\nWork Type ID: Tow Service" },
  { code: "T7", description: "Locked Out", block: "Call ID: SYN-T7\nWork Type ID: Locked Out" },
];

export const AAA_SERVICE_FIXTURES = serviceCases.map(({ code, description, block }) => ({
  code,
  description,
  block: `${block}\nStreet & City: 100 Test Way, Sample City\nMember Vehicle Name: Sample Sedan\nDrivetrain: Front Wheel Drive\nMember Name: Synthetic Privacy Canary\nMember Phone: 555-0101\nBenefit Level: Synthetic Gold\nPTA: 12/04/2026 09:42 AM\nContact ID: SYNTHETIC-CONTACT-CANARY\nPayment Details: Synthetic Payment Canary`,
}));

export const SYNTHETIC_PRIVACY_CANARIES = [
  "Synthetic Privacy Canary",
  "555-0101",
  "Synthetic Gold",
  "12/04/2026 09:42 AM",
  "SYNTHETIC-CONTACT-CANARY",
  "Synthetic Payment Canary",
] as const;
