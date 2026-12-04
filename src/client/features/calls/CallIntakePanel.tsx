import { useState, type FormEvent } from "react";
import type { CallSource, Drivetrain, ServiceCode } from "../../../shared/domain/calls.js";
import { SERVICE_CODES, SERVICE_TYPE_BY_CODE } from "../../../shared/domain/calls.js";
import { parseDropoffAddress, parsePrimaryAaaBlock } from "../../../shared/domain/aaa-parser.js";
import type { CreateCallInput } from "../../../shared/schemas/calls.js";

interface CallDraft {
  externalCallId: string;
  workType: string;
  serviceCode: ServiceCode | null;
  pickupAddress: string;
  dropoffAddress: string;
  vehicleDescription: string;
  drivetrain: Drivetrain;
  source: CallSource;
  emergency: boolean;
  tightClearance: boolean;
  highway: boolean;
  notes: string;
}

interface CallIntakePanelProps {
  hasActiveShift: boolean;
  busy: boolean;
  onAdd: (input: CreateCallInput) => Promise<void>;
}

const emptyDraft = (): CallDraft => ({
  externalCallId: "",
  workType: "",
  serviceCode: null,
  pickupAddress: "",
  dropoffAddress: "",
  vehicleDescription: "",
  drivetrain: "Unknown",
  source: "AAA",
  emergency: false,
  tightClearance: false,
  highway: false,
  notes: "",
});

export function CallIntakePanel({ hasActiveShift, busy, onAdd }: CallIntakePanelProps) {
  const [primaryPaste, setPrimaryPaste] = useState("");
  const [dropoffPaste, setDropoffPaste] = useState("");
  const [draft, setDraft] = useState<CallDraft>(emptyDraft);
  const [parserWarnings, setParserWarnings] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const isTow = draft.serviceCode === "T6";
  const canAdd = Boolean(draft.serviceCode && draft.pickupAddress.trim() && (!isTow || draft.dropoffAddress.trim()));
  const update = <K extends keyof CallDraft>(key: K, value: CallDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  const changePrimaryPaste = (value: string) => {
    setPrimaryPaste(value);
    const parsed = parsePrimaryAaaBlock(value);
    setParserWarnings(parsed.warnings);
    setDraft((current) => ({
      ...current,
      externalCallId: parsed.externalCallId ?? "",
      workType: parsed.workType ?? "",
      serviceCode: parsed.serviceCode,
      pickupAddress: parsed.pickupAddress ?? "",
      vehicleDescription: parsed.vehicleDescription ?? "",
      drivetrain: parsed.drivetrain,
      emergency: parsed.explicitEmergency,
      ...(parsed.serviceCode === "T6" ? {} : { dropoffAddress: "" }),
    }));
    if (!value.trim()) setDropoffPaste("");
  };

  const clearPrimary = () => {
    setPrimaryPaste("");
    setDropoffPaste("");
    setParserWarnings([]);
    setDraft((current) => ({
      ...current,
      externalCallId: "",
      workType: "",
      serviceCode: null,
      pickupAddress: "",
      dropoffAddress: "",
      vehicleDescription: "",
      drivetrain: "Unknown",
      emergency: false,
    }));
    setFormError(null);
  };

  const clearDropoff = () => {
    setDropoffPaste("");
    update("dropoffAddress", "");
  };

  const changeServiceCode = (value: string) => {
    const serviceCode = value ? value as ServiceCode : null;
    setDraft((current) => ({
      ...current,
      serviceCode,
      ...(serviceCode !== "T6" ? { dropoffAddress: "" } : {}),
    }));
    if (serviceCode !== "T6") setDropoffPaste("");
    setFormError(null);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (!hasActiveShift) {
      setFormError("Start a shift before adding calls to the call pool.");
      return;
    }
    if (!draft.serviceCode || !draft.pickupAddress.trim() || (isTow && !draft.dropoffAddress.trim())) {
      setFormError("Choose a service and enter the required pickup and drop-off addresses.");
      return;
    }
    const input: CreateCallInput = {
      externalCallId: draft.externalCallId.trim() || null,
      source: draft.source,
      workType: draft.workType.trim() || null,
      serviceCode: draft.serviceCode,
      serviceType: SERVICE_TYPE_BY_CODE[draft.serviceCode],
      pickupAddress: draft.pickupAddress.trim(),
      dropoffAddress: isTow ? draft.dropoffAddress.trim() : null,
      vehicleDescription: draft.vehicleDescription.trim() || null,
      drivetrain: draft.drivetrain,
      emergency: draft.emergency,
      tightClearance: draft.tightClearance,
      highway: draft.highway,
      notes: draft.notes.trim(),
    };
    try {
      await onAdd(input);
      setPrimaryPaste("");
      setDropoffPaste("");
      setDraft(emptyDraft());
      setParserWarnings([]);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "The call could not be added.");
    }
  };

  return (
    <section className="panel call-intake-panel" aria-labelledby="call-intake-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">CALL INTAKE</p>
          <h2 id="call-intake-heading">New Call / AAA Paste Parser</h2>
        </div>
        <span className="step-label">01</span>
      </div>
      <p className="panel-intro">Paste blocks are parsed in this browser. Only the reviewed fields below are sent to the local server.</p>

      <form className="call-intake-form" onSubmit={submit}>
        <section className="paste-section" aria-labelledby="primary-paste-heading">
          <div className="paste-heading">
            <h3 id="primary-paste-heading">1 · Pickup / primary AAA block</h3>
            <button className="text-button" type="button" onClick={clearPrimary}>Clear primary paste</button>
          </div>
          <label className="visually-hidden" htmlFor="primary-aaa-paste">Primary AAA call block</label>
          <textarea
            id="primary-aaa-paste"
            rows={6}
            value={primaryPaste}
            onChange={(event) => changePrimaryPaste(event.currentTarget.value)}
            placeholder="Paste the primary AAA call block here"
          />
        </section>

        {isTow && (
          <section className="paste-section" aria-labelledby="dropoff-paste-heading">
            <div className="paste-heading">
              <h3 id="dropoff-paste-heading">2 · T6 drop-off AAA block</h3>
              <button className="text-button" type="button" onClick={clearDropoff}>Clear drop-off paste</button>
            </div>
            <label className="visually-hidden" htmlFor="dropoff-aaa-paste">T6 drop-off AAA block</label>
            <textarea
              id="dropoff-aaa-paste"
              rows={4}
              value={dropoffPaste}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setDropoffPaste(value);
                update("dropoffAddress", parseDropoffAddress(value) ?? "");
              }}
              placeholder="Paste the second block; only Street & City is read"
            />
          </section>
        )}

        <section className="paste-section context-section" aria-labelledby="context-heading">
          <div className="paste-heading">
            <h3 id="context-heading">{isTow ? "3" : "2"} · Context and flags</h3>
          </div>
          <div className="flag-row">
            <label className="flag-toggle"><input type="checkbox" checked={draft.source === "COD"} onChange={(event) => update("source", event.currentTarget.checked ? "COD" : "AAA")} /><span>COD source</span></label>
            <label className="flag-toggle emergency-toggle"><input type="checkbox" checked={draft.emergency} onChange={(event) => update("emergency", event.currentTarget.checked)} /><span>Emergency / Red</span></label>
            <label className="flag-toggle"><input type="checkbox" checked={draft.tightClearance} onChange={(event) => update("tightClearance", event.currentTarget.checked)} /><span>Tight clearance / garage</span></label>
            <label className="flag-toggle"><input type="checkbox" checked={draft.highway} onChange={(event) => update("highway", event.currentTarget.checked)} /><span>Highway involved</span></label>
          </div>
          <label className="field notes-field">
            <span>Operational notes · do not include member or payment information</span>
            <textarea rows={2} maxLength={1000} value={draft.notes} onChange={(event) => update("notes", event.currentTarget.value)} placeholder="Optional dispatch-only context" />
          </label>
        </section>

        <section className="parsed-preview" aria-labelledby="parsed-preview-heading">
          <div className="preview-heading">
            <div>
              <p className="eyebrow">REVIEW BEFORE ADDING</p>
              <h3 id="parsed-preview-heading">Parsed call preview</h3>
            </div>
            <span className="preview-safe-label">PERSONAL FIELDS DISCARDED</span>
          </div>
          {parserWarnings.length > 0 && (
            <ul className="parser-warning-list" aria-label="Parser warnings">
              {parserWarnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          )}
          <div className="preview-fields">
            <label className="field">
              <span>Call ID <em>optional</em></span>
              <input maxLength={80} value={draft.externalCallId} onChange={(event) => update("externalCallId", event.currentTarget.value)} placeholder="Not found" />
            </label>
            <label className="field">
              <span>Work Type ID / description</span>
              <input maxLength={120} value={draft.workType} onChange={(event) => update("workType", event.currentTarget.value)} placeholder="Not found" />
            </label>
            <label className="field">
              <span>Service code <em>required</em></span>
              <select value={draft.serviceCode ?? ""} onChange={(event) => changeServiceCode(event.currentTarget.value)} required>
                <option value="">Choose service</option>
                {SERVICE_CODES.map((code) => <option value={code} key={code}>{code} · {SERVICE_TYPE_BY_CODE[code]}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Drivetrain <em>{draft.drivetrain === "Unknown" ? "verify" : "editable"}</em></span>
              <select value={draft.drivetrain} onChange={(event) => update("drivetrain", event.currentTarget.value as Drivetrain)}>
                <option>Unknown</option>
                <option>FWD</option>
                <option>RWD</option>
                <option>AWD/4WD</option>
              </select>
            </label>
            <label className="field full-preview-field">
              <span>Pickup / service address <em>required</em></span>
              <input maxLength={300} required value={draft.pickupAddress} onChange={(event) => update("pickupAddress", event.currentTarget.value)} placeholder="Street & City not found" />
            </label>
            {isTow && (
              <label className="field full-preview-field">
                <span>Drop-off address <em>required for T6</em></span>
                <input maxLength={300} required value={draft.dropoffAddress} onChange={(event) => update("dropoffAddress", event.currentTarget.value)} placeholder="Street & City not found" />
              </label>
            )}
            <label className="field full-preview-field">
              <span>Vehicle description</span>
              <input maxLength={160} value={draft.vehicleDescription} onChange={(event) => update("vehicleDescription", event.currentTarget.value)} placeholder="Not found" />
            </label>
          </div>
          <p className="privacy-promise">Names, phone numbers, benefit levels, contact IDs, and timestamps are not included in the parsed result or API request.</p>
          {formError && <p className="inline-error" role="alert">{formError}</p>}
          {!hasActiveShift && <p className="inline-error">Start a shift before adding calls.</p>}
          <div className="form-actions call-submit-actions">
            <button className="text-button" type="button" onClick={() => { clearPrimary(); clearDropoff(); setDraft(emptyDraft()); setFormError(null); }}>
              Clear call form
            </button>
            <button className="primary-button" type="submit" disabled={busy || !hasActiveShift || !canAdd}>
              {busy ? "Adding…" : "Add to Unassigned Calls"}
            </button>
          </div>
        </section>
      </form>
    </section>
  );
}
