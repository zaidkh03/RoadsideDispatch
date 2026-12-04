import type { Drivetrain, ParsedPrimaryCall, ServiceCode } from "./calls.js";
import { SERVICE_TYPE_BY_CODE } from "./calls.js";

const workTypeLabels = new Set(["work type id", "work type", "service description", "service type"]);
const vehicleLabels = new Set(["member vehicle name", "vehicle description", "vehicle name", "vehicle"]);
const callIdLabels = new Set(["call id", "service call id", "call number"]);
const drivetrainLabels = new Set(["drivetrain", "drive train", "drive type"]);

export function parsePrimaryAaaBlock(text: string): ParsedPrimaryCall {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const labeled = collectLabeledValues(lines);
  const externalCallId = (firstValue(labeled, callIdLabels) ?? parseHeaderCallId(lines))?.slice(0, 80) ?? null;
  const workType = firstValue(labeled, workTypeLabels)?.slice(0, 120) ?? null;
  const explicitCode = parseExplicitServiceCode(firstValue(labeled, new Set(["service code", "service type code"])));
  const serviceCode = explicitCode ?? mapServiceDescription(workType);
  const pickupAddress = firstValue(labeled, new Set(["street & city", "street and city", "pickup address", "service address"]));
  const vehicleDescription = firstValue(labeled, vehicleLabels)?.slice(0, 160) ?? null;
  const drivetrain = parseDrivetrain(firstValue(labeled, drivetrainLabels));
  const warnings: string[] = [];

  if (!externalCallId) warnings.push("Call ID was not found; a local reference will be used.");
  if (!workType) warnings.push("Work type description was not found.");
  if (!serviceCode) warnings.push("Service type was not recognized; choose a service manually.");
  if (!pickupAddress) warnings.push("Pickup/service address was not found.");
  if (drivetrain === "Unknown") warnings.push("Drivetrain was not explicitly confirmed; verify it manually.");

  return {
    externalCallId,
    workType,
    serviceCode,
    serviceType: serviceCode ? SERVICE_TYPE_BY_CODE[serviceCode] : null,
    pickupAddress,
    vehicleDescription,
    drivetrain,
    explicitEmergency: detectExplicitEmergency(lines),
    warnings,
  };
}

/** Reads only the address label from the second T6 block. */
export function parseDropoffAddress(text: string): string | null {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const labeled = collectLabeledValues(lines);
  return firstValue(labeled, new Set(["street & city", "street and city"])) ?? null;
}

function collectLabeledValues(lines: string[]): Map<string, string> {
  const values = new Map<string, string>();
  for (const line of lines) {
    const match = line.match(/^\s*([^:]+?)\s*:\s*(.*?)\s*$/);
    if (!match) continue;
    const label = normalizeLabel(match[1]);
    if (match[2] && !values.has(label)) values.set(label, match[2].slice(0, 300));
  }
  return values;
}

function normalizeLabel(label: string): string {
  return label.toLowerCase().replace(/[._-]+/g, " ").replace(/\s+/g, " ").trim();
}

function firstValue(values: Map<string, string>, labels: Set<string>): string | null {
  for (const label of labels) {
    const value = values.get(label);
    if (value) return value.trim().slice(0, 300) || null;
  }
  return null;
}

function parseHeaderCallId(lines: string[]): string | null {
  for (const line of lines.slice(0, 3)) {
    const match = line.match(/^\s*(SA-[A-Z0-9-]+)\b/i) ?? line.match(/^\s*(?:AAA\s+)?(\d{6,12})\s*\(/i);
    if (match) return match[1].slice(0, 80);
  }
  return null;
}

function parseExplicitServiceCode(value: string | null): ServiceCode | null {
  if (!value) return null;
  const match = value.match(/\b(T1|T3|T4|T5|T6|T7)\b/i);
  return match ? match[1].toUpperCase() as ServiceCode : null;
}

function mapServiceDescription(description: string | null): ServiceCode | null {
  if (!description) return null;
  const explicit = parseExplicitServiceCode(description);
  if (explicit) return explicit;
  const value = description.toLowerCase();
  if (/\b(lock.?out|locked out|keys? locked)\b/.test(value)) return "T7";
  if (/\b(flat tire|flat tyre|tire change|tyre change|puncture)\b/.test(value)) return "T1";
  if (/\b(battery|jump ?start)\b/.test(value)) return "T3";
  if (/\b(unknown issue|unknown problem|unknown breakdown)\b/.test(value)) return "T4";
  if (/\b(fuel|gasoline|out of gas|fuel delivery)\b/.test(value)) return "T5";
  if (/\b(tow|towing)\b/.test(value)) return "T6";
  return null;
}

function parseDrivetrain(value: string | null): Drivetrain {
  if (!value) return "Unknown";
  const normalized = value.toLowerCase().replace(/[\s_-]+/g, "");
  if (/^(fwd|frontwheeldrive|frontwheel(frontdrive)?)$/.test(normalized)) return "FWD";
  if (/^(rwd|rearwheeldrive|rearwheel(reardrive)?)$/.test(normalized)) return "RWD";
  if (/^(awd|4wd|4x4|allwheel|allwheeldrive|fourwheel|fourwheeldrive)$/.test(normalized)) return "AWD/4WD";
  return "Unknown";
}

function detectExplicitEmergency(lines: string[]): boolean {
  return lines.some((line) => {
    const match = line.match(/^\s*(emergency|priority|priority level|call priority|call type|subject)\s*:\s*(.*?)\s*$/i);
    if (!match) return false;
    const value = match[2].toLowerCase();
    if (/\b(no|false|none|routine|standard)\b/.test(value)) return false;
    return /\b(red|emergency|urgent|yes|true)\b/.test(value);
  });
}
