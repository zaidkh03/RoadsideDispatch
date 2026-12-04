import { useState, type FormEvent } from "react";
import type { GeneralSettings } from "../../../shared/domain/dispatch.js";
import type { SettingsInput } from "../../../shared/schemas/dispatch.js";

interface SettingsPanelProps {
  settings: GeneralSettings;
  busy: boolean;
  onSave: (settings: SettingsInput) => Promise<void>;
}

const numericFields: {
  key: Exclude<keyof SettingsInput, "stationAddress">;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: "towHookupMinutes", label: "Tow hookup / on-scene", unit: "min", min: 1, max: 240, step: 1 },
  { key: "towUnloadMinutes", label: "Tow unloading", unit: "min", min: 1, max: 240, step: 1 },
  { key: "t1Minutes", label: "T1 · Flat tire", unit: "min", min: 1, max: 240, step: 1 },
  { key: "t3Minutes", label: "T3 · Battery", unit: "min", min: 1, max: 240, step: 1 },
  { key: "t4Minutes", label: "T4 · Unknown issue", unit: "min", min: 1, max: 240, step: 1 },
  { key: "t5Minutes", label: "T5 · Fuel", unit: "min", min: 1, max: 240, step: 1 },
  { key: "t7Minutes", label: "T7 · Lockout", unit: "min", min: 1, max: 240, step: 1 },
  { key: "wheelLiftShortTowMiles", label: "Wheel-lift short-tow cap", unit: "road mi", min: 0, max: 1000, step: 0.25 },
  { key: "swapSuggestionThresholdMinutes", label: "Swap suggestion threshold", unit: "min", min: 0, max: 240, step: 1 },
];

export function SettingsPanel({ settings, busy, onSave }: SettingsPanelProps) {
  const [form, setForm] = useState<SettingsInput>(settings);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onSave(form).catch(() => undefined);
  };

  return (
    <section className="panel settings-panel" aria-labelledby="settings-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PERSISTENT CONFIGURATION</p>
          <h2 id="settings-heading">Settings</h2>
        </div>
        <span className="step-label">01</span>
      </div>
      <p className="panel-intro">Saved on this computer and retained between shifts.</p>
      <form className="settings-form" onSubmit={submit}>
        <label className="field full-field">
          <span>Station / garage address</span>
          <input
            value={form.stationAddress}
            maxLength={200}
            onChange={(event) => setForm({ ...form, stationAddress: event.currentTarget.value })}
            placeholder="Optional starting location"
          />
        </label>
        <div className="settings-fields">
          {numericFields.map((field) => (
            <label className="field" key={field.key}>
              <span>{field.label}</span>
              <div className="input-with-unit">
                <input
                  type="number"
                  required
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  value={form[field.key]}
                  onChange={(event) => setForm({ ...form, [field.key]: event.currentTarget.valueAsNumber })}
                />
                <small>{field.unit}</small>
              </div>
            </label>
          ))}
        </div>
        <div className="form-actions">
          <span className="muted-note">Changes save to the local SQLite file.</span>
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save settings"}
          </button>
        </div>
        <p className="saved-at">Last saved {new Date(settings.updatedAt).toLocaleString()}</p>
      </form>
    </section>
  );
}
