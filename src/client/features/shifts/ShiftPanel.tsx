import { useMemo, useState, type FormEvent } from "react";
import type { CurrentShift, DriverTemplate, ShiftRosterMember, VehicleTemplate } from "../../../shared/domain/dispatch.js";
import type { Assignment } from "../../../shared/schemas/dispatch.js";

interface ShiftPanelProps {
  drivers: DriverTemplate[];
  vehicles: VehicleTemplate[];
  shift: CurrentShift | null;
  pending: string | null;
  onStart: (assignments: Assignment[]) => Promise<void>;
  onUpdateRoster: (shift: CurrentShift, assignments: Assignment[]) => Promise<void>;
}

export function ShiftPanel({ drivers, vehicles, shift, pending, onStart, onUpdateRoster }: ShiftPanelProps) {
  const [editingRoster, setEditingRoster] = useState(false);
  const [showEndShiftInfo, setShowEndShiftInfo] = useState(false);

  if (!shift || editingRoster) {
    return (
      <>
        <section className="panel shift-panel" aria-labelledby="shift-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">CURRENT OPERATIONS</p>
              <h2 id="shift-heading">{shift ? "Edit Shift Roster" : "Start Shift"}</h2>
            </div>
            <span className="step-label">03</span>
          </div>
          <p className="panel-intro">
            {shift ? "Choose the drivers working now and their current vehicles." : "Select today's drivers and pair each with one available vehicle."}
          </p>
          <RosterEditor
            key={shift ? `${shift.id}-${shift.revision}` : "new-shift"}
            drivers={drivers}
            vehicles={vehicles}
            initialAssignments={shift?.assignments ?? []}
            busy={pending === "shift:start" || pending === "shift:roster"}
            submitLabel={shift ? "Save roster" : "Start Shift"}
            onCancel={shift ? () => setEditingRoster(false) : undefined}
            onSubmit={async (assignments) => {
              if (shift) {
                await onUpdateRoster(shift, assignments);
                setEditingRoster(false);
              } else {
                await onStart(assignments);
              }
            }}
          />
        </section>
        {showEndShiftInfo && <EndShiftInfo onClose={() => setShowEndShiftInfo(false)} />}
      </>
    );
  }

  return (
    <>
      <section className="panel shift-panel" aria-labelledby="shift-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">CURRENT OPERATIONS</p>
            <h2 id="shift-heading">Active Shift</h2>
          </div>
          <span className="active-shift-badge"><span className="status-dot" aria-hidden="true" />ACTIVE</span>
        </div>
        <p className="shift-started">Started {new Date(shift.startedAt).toLocaleString()}</p>
        <div className="roster-heading">
          <h3>Live Roster</h3>
          <span>{shift.assignments.length} drivers · revision {shift.revision}</span>
        </div>
        <div className="roster-list">
          {shift.assignments.map((member) => (
            <article className="roster-card" key={member.driverId}>
              <div className="roster-avatar" aria-hidden="true">{member.driverName.trim().slice(0, 1).toUpperCase()}</div>
              <div className="roster-copy">
                <strong>{member.driverName}</strong>
                <span>{member.vehicleLabel} <i>·</i> {member.truckType}</span>
              </div>
              <span className="roster-state">ON SHIFT</span>
            </article>
          ))}
        </div>
        <div className="shift-actions">
          <button className="secondary-button" type="button" onClick={() => setEditingRoster(true)}>
            Edit roster
          </button>
          <button className="danger-quiet-button" type="button" onClick={() => setShowEndShiftInfo(true)}>
            End Shift &amp; Clear Board
          </button>
        </div>
        <p className="shift-retention-note">This roster is saved locally and remains active after an application restart.</p>
      </section>
      {showEndShiftInfo && <EndShiftInfo onClose={() => setShowEndShiftInfo(false)} />}
    </>
  );
}

function RosterEditor({
  drivers,
  vehicles,
  initialAssignments,
  busy,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  drivers: DriverTemplate[];
  vehicles: VehicleTemplate[];
  initialAssignments: ShiftRosterMember[];
  busy: boolean;
  submitLabel: string;
  onCancel?: () => void;
  onSubmit: (assignments: Assignment[]) => Promise<void>;
}) {
  const currentVehicleByDriver = useMemo(
    () => new Map(initialAssignments.map((member) => [member.driverId, member.vehicleId])),
    [initialAssignments],
  );
  const [selectedDrivers, setSelectedDrivers] = useState<Set<string>>(
    () => new Set(initialAssignments.map((member) => member.driverId)),
  );
  const [vehicleByDriver, setVehicleByDriver] = useState<Record<string, string>>(
    () => Object.fromEntries(initialAssignments.map((member) => [member.driverId, member.vehicleId])),
  );
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const selectableDrivers = drivers.filter((driver) => driver.isActive || currentVehicleByDriver.has(driver.id));
  const assignments = [...selectedDrivers].map((driverId) => ({
    driverId,
    vehicleId: vehicleByDriver[driverId] ?? "",
  }));
  const hasAllVehicles = assignments.length > 0 && assignments.every((assignment) => assignment.vehicleId.length > 0);
  const hasUniqueVehicles = new Set(assignments.map((assignment) => assignment.vehicleId)).size === assignments.length;

  const toggleDriver = (driverId: string, selected: boolean) => {
    setValidationMessage(null);
    setSelectedDrivers((previous) => {
      const next = new Set(previous);
      if (selected) next.add(driverId);
      else next.delete(driverId);
      return next;
    });
    if (!selected) {
      setVehicleByDriver((previous) => {
        const next = { ...previous };
        delete next[driverId];
        return next;
      });
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!assignments.length) {
      setValidationMessage("Select at least one driver to start a shift.");
      return;
    }
    if (!hasAllVehicles) {
      setValidationMessage("Choose a vehicle for every selected driver.");
      return;
    }
    if (!hasUniqueVehicles) {
      setValidationMessage("Each vehicle can be assigned to one driver per shift.");
      return;
    }
    setValidationMessage(null);
    try {
      await onSubmit(assignments);
    } catch (error) {
      setValidationMessage(error instanceof Error ? error.message : "The roster could not be saved.");
    }
  };

  return (
    <form className="roster-editor" onSubmit={submit}>
      {selectableDrivers.length === 0 && <p className="empty-state">Add and enable a driver template before starting a shift.</p>}
      {selectableDrivers.map((driver) => {
        const checked = selectedDrivers.has(driver.id);
        const currentVehicle = currentVehicleByDriver.get(driver.id);
        const assignedToAnother = new Set(
          [...selectedDrivers]
            .filter((selectedId) => selectedId !== driver.id)
            .map((selectedId) => vehicleByDriver[selectedId])
            .filter(Boolean),
        );
        const availableVehicles = vehicles.filter((vehicle) =>
          (vehicle.isActive || vehicle.id === currentVehicle) &&
          (!assignedToAnother.has(vehicle.id) || vehicle.id === currentVehicle),
        );
        return (
          <div className={`driver-choice ${checked ? "driver-choice-selected" : ""}`} key={driver.id}>
            <label className="driver-choice-name">
              <input type="checkbox" checked={checked} onChange={(event) => toggleDriver(driver.id, event.currentTarget.checked)} />
              <span>
                <strong>{driver.name}</strong>
                {!driver.isActive && <small>disabled template · current roster</small>}
              </span>
            </label>
            {checked && (
              <label className="field vehicle-choice-field">
                <span>Shift vehicle</span>
                <select
                  required
                  value={vehicleByDriver[driver.id] ?? ""}
                  onChange={(event) => {
                    setVehicleByDriver({ ...vehicleByDriver, [driver.id]: event.currentTarget.value });
                    setValidationMessage(null);
                  }}
                >
                  <option value="">Choose vehicle</option>
                  {availableVehicles.map((vehicle) => (
                    <option value={vehicle.id} key={vehicle.id}>{vehicle.label} · {vehicle.truckType}</option>
                  ))}
                </select>
                {availableVehicles.length === 0 && <small className="field-error">No unassigned active vehicles available.</small>}
              </label>
            )}
          </div>
        );
      })}
      {validationMessage && <p className="inline-error" role="alert">{validationMessage}</p>}
      <div className="form-actions roster-form-actions">
        {onCancel ? <button className="text-button" type="button" onClick={onCancel}>Cancel</button> : <span className="muted-note">One vehicle per selected driver</span>}
        <button className="primary-button" type="submit" disabled={busy || !assignments.length || !hasAllVehicles || !hasUniqueVehicles}>
          {busy ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function EndShiftInfo({ onClose }: { onClose: () => void }) {
  return (
    <div className="dialog-backdrop">
      <section className="confirmation-dialog" role="dialog" aria-modal="true" aria-labelledby="end-shift-heading">
        <p className="eyebrow">SHIFT ACTION</p>
        <h2 id="end-shift-heading">End Shift &amp; Clear Board</h2>
        <p>Ending a shift will clear its operational roster and shift data while keeping settings and reusable templates.</p>
        <p className="dialog-stage-note">The clear workflow is intentionally deferred. This Stage 2 preview does not end the shift or delete anything.</p>
        <div className="dialog-actions">
          <button className="secondary-button" type="button" onClick={onClose}>Keep shift</button>
          <button className="danger-quiet-button" type="button" disabled>End Shift &amp; Clear Board · later stage</button>
        </div>
      </section>
    </div>
  );
}
