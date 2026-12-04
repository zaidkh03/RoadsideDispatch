import { useState, type FormEvent } from "react";
import type { DriverTemplate, VehicleTemplate } from "../../../shared/domain/dispatch.js";
import type { CreateDriverInput, CreateVehicleInput, UpdateDriverInput, UpdateVehicleInput } from "../../../shared/schemas/dispatch.js";

interface TemplatesPanelProps {
  drivers: DriverTemplate[];
  vehicles: VehicleTemplate[];
  pending: string | null;
  onCreateDriver: (input: CreateDriverInput) => Promise<void>;
  onUpdateDriver: (id: string, input: UpdateDriverInput) => Promise<void>;
  onCreateVehicle: (input: CreateVehicleInput) => Promise<void>;
  onUpdateVehicle: (id: string, input: UpdateVehicleInput) => Promise<void>;
}

export function TemplatesPanel(props: TemplatesPanelProps) {
  const [newDriverName, setNewDriverName] = useState("");
  const [newVehicleLabel, setNewVehicleLabel] = useState("");
  const [newVehicleType, setNewVehicleType] = useState<CreateVehicleInput["truckType"]>("Flatbed");

  const addDriver = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newDriverName.trim();
    if (!name) return;
    void props.onCreateDriver({ name }).then(() => setNewDriverName(""), () => undefined);
  };

  const addVehicle = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const label = newVehicleLabel.trim();
    if (!label) return;
    void props.onCreateVehicle({ label, truckType: newVehicleType }).then(() => setNewVehicleLabel(""), () => undefined);
  };

  return (
    <section className="panel templates-panel" aria-labelledby="templates-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">REUSABLE ROSTER</p>
          <h2 id="templates-heading">Driver &amp; Vehicle Templates</h2>
        </div>
        <span className="step-label">02</span>
      </div>
      <p className="panel-intro">Drivers and vehicles are separate templates. Pairings are made per shift.</p>

      <section className="template-section" aria-labelledby="drivers-heading">
        <div className="subsection-heading">
          <h3 id="drivers-heading">Drivers</h3>
          <span>{props.drivers.filter((driver) => driver.isActive).length} active</span>
        </div>
        <form className="add-template-form" onSubmit={addDriver}>
          <label className="field grow-field">
            <span className="visually-hidden">New driver name</span>
            <input
              required
              maxLength={80}
              value={newDriverName}
              onChange={(event) => setNewDriverName(event.currentTarget.value)}
              placeholder="Add driver name"
            />
          </label>
          <button className="secondary-button" type="submit" disabled={props.pending === "driver:create"}>
            Add driver
          </button>
        </form>
        <div className="template-list">
          {props.drivers.map((driver) => (
            <DriverTemplateRow
              key={`${driver.id}-${driver.updatedAt}`}
              driver={driver}
              busy={props.pending === `driver:${driver.id}`}
              onSave={(input) => props.onUpdateDriver(driver.id, input)}
            />
          ))}
        </div>
      </section>

      <section className="template-section vehicle-section" aria-labelledby="vehicles-heading">
        <div className="subsection-heading">
          <h3 id="vehicles-heading">Vehicles</h3>
          <span>{props.vehicles.filter((vehicle) => vehicle.isActive).length} active</span>
        </div>
        <form className="add-template-form" onSubmit={addVehicle}>
          <label className="field grow-field">
            <span className="visually-hidden">New vehicle number or label</span>
            <input
              required
              maxLength={80}
              value={newVehicleLabel}
              onChange={(event) => setNewVehicleLabel(event.currentTarget.value)}
              placeholder="Add vehicle number / label"
            />
          </label>
          <label className="visually-hidden" htmlFor="new-vehicle-type">New vehicle type</label>
          <select id="new-vehicle-type" value={newVehicleType} onChange={(event) => setNewVehicleType(event.currentTarget.value as CreateVehicleInput["truckType"])}>
            <option>Flatbed</option>
            <option>Wheel-Lift</option>
            <option>Light Service</option>
          </select>
          <button className="secondary-button" type="submit" disabled={props.pending === "vehicle:create"}>
            Add vehicle
          </button>
        </form>
        <div className="template-list">
          {props.vehicles.map((vehicle) => (
            <VehicleTemplateRow
              key={`${vehicle.id}-${vehicle.updatedAt}`}
              vehicle={vehicle}
              busy={props.pending === `vehicle:${vehicle.id}`}
              onSave={(input) => props.onUpdateVehicle(vehicle.id, input)}
            />
          ))}
        </div>
      </section>
      <p className="template-footnote">Disabling a template keeps it saved and hides it from new shift selection.</p>
    </section>
  );
}

function DriverTemplateRow({
  driver,
  busy,
  onSave,
}: {
  driver: DriverTemplate;
  busy: boolean;
  onSave: (input: UpdateDriverInput) => Promise<void>;
}) {
  const [name, setName] = useState(driver.name);
  const [isActive, setIsActive] = useState(driver.isActive);

  return (
    <form className={`template-row ${driver.isActive ? "" : "template-inactive"}`} onSubmit={(event) => {
      event.preventDefault();
      void onSave({ name, isActive }).catch(() => undefined);
    }}>
      <label className="field grow-field" htmlFor={`driver-${driver.id}`}>
        <span className="visually-hidden">Driver name</span>
        <input id={`driver-${driver.id}`} required maxLength={80} value={name} onChange={(event) => setName(event.currentTarget.value)} />
      </label>
      <label className="active-toggle">
        <input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.currentTarget.checked)} />
        <span>{isActive ? "Active" : "Disabled"}</span>
      </label>
      <button className="text-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
    </form>
  );
}

function VehicleTemplateRow({
  vehicle,
  busy,
  onSave,
}: {
  vehicle: VehicleTemplate;
  busy: boolean;
  onSave: (input: UpdateVehicleInput) => Promise<void>;
}) {
  const [label, setLabel] = useState(vehicle.label);
  const [truckType, setTruckType] = useState(vehicle.truckType);
  const [isActive, setIsActive] = useState(vehicle.isActive);

  return (
    <form className={`template-row vehicle-template-row ${vehicle.isActive ? "" : "template-inactive"}`} onSubmit={(event) => {
      event.preventDefault();
      void onSave({ label, truckType, isActive }).catch(() => undefined);
    }}>
      <label className="field grow-field" htmlFor={`vehicle-${vehicle.id}`}>
        <span className="visually-hidden">Vehicle number or label</span>
        <input id={`vehicle-${vehicle.id}`} required maxLength={80} value={label} onChange={(event) => setLabel(event.currentTarget.value)} />
      </label>
      <label className="visually-hidden" htmlFor={`type-${vehicle.id}`}>Truck type</label>
      <select id={`type-${vehicle.id}`} value={truckType} onChange={(event) => setTruckType(event.currentTarget.value as VehicleTemplate["truckType"])}>
        <option>Flatbed</option>
        <option>Wheel-Lift</option>
        <option>Light Service</option>
      </select>
      <label className="active-toggle compact-toggle">
        <input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.currentTarget.checked)} />
        <span className="visually-hidden">Active</span>
      </label>
      <button className="text-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
    </form>
  );
}
