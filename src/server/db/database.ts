import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

export const DEFAULT_SETTINGS = {
  stationAddress: "",
  towHookupMinutes: 10,
  towUnloadMinutes: 10,
  t1Minutes: 15,
  t3Minutes: 12,
  t4Minutes: 15,
  t5Minutes: 10,
  t7Minutes: 10,
  wheelLiftShortTowMiles: 4,
  swapSuggestionThresholdMinutes: 10,
} as const;

interface Migration {
  version: number;
  sql: string;
}

const migrations: Migration[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE app_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        station_address TEXT NOT NULL DEFAULT '' CHECK (length(station_address) <= 200),
        tow_hookup_minutes INTEGER NOT NULL CHECK (tow_hookup_minutes BETWEEN 1 AND 240),
        tow_unload_minutes INTEGER NOT NULL CHECK (tow_unload_minutes BETWEEN 1 AND 240),
        t1_minutes INTEGER NOT NULL CHECK (t1_minutes BETWEEN 1 AND 240),
        t3_minutes INTEGER NOT NULL CHECK (t3_minutes BETWEEN 1 AND 240),
        t4_minutes INTEGER NOT NULL CHECK (t4_minutes BETWEEN 1 AND 240),
        t5_minutes INTEGER NOT NULL CHECK (t5_minutes BETWEEN 1 AND 240),
        t7_minutes INTEGER NOT NULL CHECK (t7_minutes BETWEEN 1 AND 240),
        wheel_lift_short_tow_miles REAL NOT NULL CHECK (wheel_lift_short_tow_miles BETWEEN 0 AND 1000),
        swap_suggestion_threshold_minutes INTEGER NOT NULL CHECK (swap_suggestion_threshold_minutes BETWEEN 0 AND 240),
        updated_at TEXT NOT NULL
      );

      CREATE TABLE driver_templates (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE vehicle_templates (
        id TEXT PRIMARY KEY,
        label TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(label) BETWEEN 1 AND 80),
        truck_type TEXT NOT NULL CHECK (truck_type IN ('Flatbed', 'Wheel-Lift', 'Light Service')),
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE shifts (
        id TEXT PRIMARY KEY,
        started_at TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1)
      );
      CREATE UNIQUE INDEX one_active_shift ON shifts(is_active) WHERE is_active = 1;

      CREATE TABLE shift_assignments (
        shift_id TEXT NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
        driver_id TEXT NOT NULL REFERENCES driver_templates(id) ON DELETE RESTRICT,
        vehicle_id TEXT NOT NULL REFERENCES vehicle_templates(id) ON DELETE RESTRICT,
        assigned_at TEXT NOT NULL,
        PRIMARY KEY (shift_id, driver_id),
        UNIQUE (shift_id, vehicle_id)
      );
    `,
  },
  {
    version: 2,
    sql: `
      CREATE TABLE calls (
        id TEXT PRIMARY KEY,
        shift_id TEXT NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
        external_call_id TEXT CHECK (external_call_id IS NULL OR length(external_call_id) BETWEEN 1 AND 80),
        source TEXT NOT NULL CHECK (source IN ('AAA', 'COD')),
        work_type TEXT CHECK (work_type IS NULL OR length(work_type) <= 120),
        service_code TEXT NOT NULL CHECK (service_code IN ('T1', 'T3', 'T4', 'T5', 'T6', 'T7')),
        service_type TEXT NOT NULL CHECK (length(service_type) BETWEEN 1 AND 40),
        pickup_address TEXT NOT NULL CHECK (length(pickup_address) BETWEEN 1 AND 300),
        dropoff_address TEXT CHECK (dropoff_address IS NULL OR length(dropoff_address) BETWEEN 1 AND 300),
        vehicle_description TEXT CHECK (vehicle_description IS NULL OR length(vehicle_description) <= 160),
        drivetrain TEXT NOT NULL CHECK (drivetrain IN ('FWD', 'RWD', 'AWD/4WD', 'Unknown')),
        emergency INTEGER NOT NULL CHECK (emergency IN (0, 1)),
        tight_clearance INTEGER NOT NULL CHECK (tight_clearance IN (0, 1)),
        highway INTEGER NOT NULL CHECK (highway IN (0, 1)),
        notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 1000),
        created_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Unassigned' CHECK (status = 'Unassigned'),
        CHECK (
          (service_code = 'T6' AND dropoff_address IS NOT NULL) OR
          (service_code <> 'T6' AND dropoff_address IS NULL)
        )
      );
      CREATE UNIQUE INDEX calls_external_id_per_shift
        ON calls(shift_id, external_call_id COLLATE NOCASE) WHERE external_call_id IS NOT NULL;
      CREATE INDEX calls_by_shift_created ON calls(shift_id, created_at, id);
    `,
  },
];

export function createDatabase(databasePath = process.env.DATABASE_PATH ?? "./data/roadside-dispatch.sqlite"): Database.Database {
  const resolvedPath = databasePath === ":memory:" ? databasePath : resolve(databasePath);
  if (resolvedPath !== ":memory:") mkdirSync(dirname(resolvedPath), { recursive: true });

  const database = new Database(resolvedPath);
  try {
    database.pragma("foreign_keys = ON");
    database.pragma("journal_mode = WAL");
    database.pragma("busy_timeout = 5000");
    runMigrations(database);
    seedReusableRecords(database);
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}

function runMigrations(database: Database.Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const hasMigration = database.prepare("SELECT 1 FROM schema_migrations WHERE version = ?");
  const recordMigration = database.prepare("INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)");
  for (const migration of migrations) {
    if (hasMigration.get(migration.version)) continue;
    const apply = database.transaction(() => {
      database.exec(migration.sql);
      recordMigration.run(migration.version, new Date().toISOString());
    });
    apply.immediate();
  }
}

function seedReusableRecords(database: Database.Database): void {
  const now = new Date().toISOString();
  database.prepare(`
    INSERT OR IGNORE INTO app_settings (
      id, station_address, tow_hookup_minutes, tow_unload_minutes,
      t1_minutes, t3_minutes, t4_minutes, t5_minutes, t7_minutes,
      wheel_lift_short_tow_miles, swap_suggestion_threshold_minutes, updated_at
    ) VALUES (1, @stationAddress, @towHookupMinutes, @towUnloadMinutes,
      @t1Minutes, @t3Minutes, @t4Minutes, @t5Minutes, @t7Minutes,
      @wheelLiftShortTowMiles, @swapSuggestionThresholdMinutes, @updatedAt)
  `).run({ ...DEFAULT_SETTINGS, updatedAt: now });

  const insertDriver = database.prepare(`
    INSERT OR IGNORE INTO driver_templates (id, name, is_active, created_at, updated_at)
    VALUES (?, ?, 1, ?, ?)
  `);
  const insertVehicle = database.prepare(`
    INSERT OR IGNORE INTO vehicle_templates (id, label, truck_type, is_active, created_at, updated_at)
    VALUES (?, ?, ?, 1, ?, ?)
  `);

  const seed = database.transaction(() => {
    ["Driver Demo 01", "Driver Demo 02", "Driver Demo 03", "Driver Demo 04"].forEach((name, index) => {
      insertDriver.run(`demo-driver-${String(index + 1).padStart(2, "0")}`, name, now, now);
    });
    const vehicles = [
      ["demo-vehicle-fb-01", "DEMO-FB-01", "Flatbed"],
      ["demo-vehicle-fb-02", "DEMO-FB-02", "Flatbed"],
      ["demo-vehicle-wl-01", "DEMO-WL-01", "Wheel-Lift"],
      ["demo-vehicle-ls-01", "DEMO-LS-01", "Light Service"],
    ] as const;
    vehicles.forEach(([id, label, truckType]) => insertVehicle.run(id, label, truckType, now, now));
  });
  seed.immediate();
}
