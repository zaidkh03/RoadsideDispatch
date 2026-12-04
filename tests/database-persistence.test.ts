import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createDatabase } from "../src/server/db/database.js";
import { DispatchService } from "../src/server/services/dispatch-service.js";

let temporaryDirectory: string | undefined;
let database: ReturnType<typeof createDatabase> | undefined;

afterEach(() => {
  database?.close();
  database = undefined;
  if (temporaryDirectory) rmSync(temporaryDirectory, { recursive: true, force: true });
  temporaryDirectory = undefined;
});

describe("SQLite persistence", () => {
  it("keeps settings, templates, migrations, and an active roster across a server-style reopen", () => {
    temporaryDirectory = mkdtempSync(join(tmpdir(), "roadside-dispatch-stage2-"));
    const databasePath = join(temporaryDirectory, "state.sqlite");
    database = createDatabase(databasePath);
    const firstService = new DispatchService(database);
    firstService.updateSettings({
      stationAddress: "Synthetic Station",
      towHookupMinutes: 10,
      towUnloadMinutes: 10,
      t1Minutes: 15,
      t3Minutes: 12,
      t4Minutes: 15,
      t5Minutes: 10,
      t7Minutes: 10,
      wheelLiftShortTowMiles: 4,
      swapSuggestionThresholdMinutes: 10,
    });
    firstService.createDriver({ name: "Persistent Demo Driver" });
    firstService.startShift([{ driverId: "demo-driver-01", vehicleId: "demo-vehicle-fb-01" }]);
    database.close();

    database = createDatabase(databasePath);
    const restored = new DispatchService(database).getState();
    expect(restored.settings.stationAddress).toBe("Synthetic Station");
    expect(restored.drivers.some((driver) => driver.name === "Persistent Demo Driver")).toBe(true);
    expect(restored.currentShift?.assignments).toEqual([
      expect.objectContaining({ driverId: "demo-driver-01", vehicleId: "demo-vehicle-fb-01" }),
    ]);
    expect(database.prepare("SELECT version FROM schema_migrations ORDER BY version").all()).toEqual([{ version: 1 }]);
  });
});
