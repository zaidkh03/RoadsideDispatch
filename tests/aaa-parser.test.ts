import { describe, expect, it } from "vitest";
import { parseDropoffAddress, parsePrimaryAaaBlock } from "../src/shared/domain/aaa-parser.js";
import { AAA_SERVICE_FIXTURES, SYNTHETIC_PRIVACY_CANARIES } from "./fixtures/aaa-blocks.js";

describe("browser-side AAA parser", () => {
  it.each(AAA_SERVICE_FIXTURES)("maps $description to $code and returns only allowlisted fields", ({ code, block }) => {
    const parsed = parsePrimaryAaaBlock(block);
    const serialized = JSON.stringify(parsed);

    expect(parsed).toMatchObject({
      externalCallId: `SYN-${code}`,
      workType: expect.any(String),
      serviceCode: code,
      pickupAddress: "100 Test Way, Sample City",
      vehicleDescription: "Sample Sedan",
      drivetrain: "FWD",
    });
    expect(parsed.serviceType).toBeDefined();
    expect(parsed).not.toHaveProperty("rawText");
    expect(parsed).not.toHaveProperty("originalBlock");
    for (const canary of SYNTHETIC_PRIVACY_CANARIES) expect(serialized).not.toContain(canary);
  });

  it("handles reordered labels and extra whitespace", () => {
    const parsed = parsePrimaryAaaBlock(`
      Member Name : Ignored Synthetic Name
      Street & City :   42 Example Road, Sampleton
      Work Type ID:    Battery Service
      Call ID :  SYN-ORDER-01
      Drivetrain : rear wheel drive
    `);

    expect(parsed).toMatchObject({
      externalCallId: "SYN-ORDER-01",
      workType: "Battery Service",
      serviceCode: "T3",
      pickupAddress: "42 Example Road, Sampleton",
      drivetrain: "RWD",
    });
    expect(JSON.stringify(parsed)).not.toContain("Ignored Synthetic Name");
  });

  it("warns for missing and unknown fields without inventing a service", () => {
    const parsed = parsePrimaryAaaBlock("Member Name: Ignored Canary");
    const unknownService = parsePrimaryAaaBlock("Work Type ID: Synthetic Specialty Item\nStreet & City: 12 Sample Road, Sample City");

    expect(parsed.externalCallId).toBeNull();
    expect(parsed.workType).toBeNull();
    expect(parsed.serviceCode).toBeNull();
    expect(parsed.pickupAddress).toBeNull();
    expect(parsed.drivetrain).toBe("Unknown");
    expect(parsed.warnings).toEqual(expect.arrayContaining([
      expect.stringContaining("Call ID"),
      expect.stringContaining("Work type"),
      expect.stringContaining("Service type"),
      expect.stringContaining("address"),
      expect.stringContaining("Drivetrain"),
    ]));
    expect(unknownService.serviceCode).toBeNull();
    expect(unknownService.warnings).toEqual(expect.arrayContaining([expect.stringContaining("Service type was not recognized")]));
    expect(JSON.stringify(parsed)).not.toContain("Ignored Canary");
  });

  it("accepts explicit codes and explicit drivetrain/emergency values only", () => {
    const parsed = parsePrimaryAaaBlock(`
      Service Code: T5
      Service Description: A custom label that is not mapped
      Street & City: 1 Synthetic Lane, Sample City
      Drivetrain: AWD
      Priority Level: Red
      Highway: No
    `);
    const routine = parsePrimaryAaaBlock(`
      Work Type ID: Tow Service
      Street & City: 2 Synthetic Lane, Sample City
      Priority: Routine
    `);

    expect(parsed.serviceCode).toBe("T5");
    expect(parsed.drivetrain).toBe("AWD/4WD");
    expect(parsed.explicitEmergency).toBe(true);
    expect(routine.explicitEmergency).toBe(false);
  });

  it("reads only Street & City from the second T6 block", () => {
    const dropoff = parseDropoffAddress(`
      Contact ID: SYNTHETIC-DROPOFF-CONTACT
      Member Name: Ignored Dropoff Canary
      Street & City: 800 Test Avenue, Sample City
      Phone: 555-0102
      Arrival Time: 11:15 AM
    `);

    expect(dropoff).toBe("800 Test Avenue, Sample City");
    expect(JSON.stringify({ dropoff })).not.toContain("SYNTHETIC-DROPOFF-CONTACT");
    expect(parseDropoffAddress("Drop off street: Not accepted" )).toBeNull();
  });
});
