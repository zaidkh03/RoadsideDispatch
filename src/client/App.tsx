import { useCallback, useEffect, useState } from "react";
import { io } from "socket.io-client";
import type { ConnectionStatus, DispatchState, HealthResponse } from "../shared/domain/dispatch.js";
import type {
  Assignment,
  CreateDriverInput,
  CreateVehicleInput,
  SettingsInput,
  UpdateDriverInput,
  UpdateVehicleInput,
} from "../shared/schemas/dispatch.js";
import type { CreateCallInput } from "../shared/schemas/calls.js";
import { dispatchApi } from "./api.js";
import { SettingsPanel } from "./features/settings/SettingsPanel.js";
import { TemplatesPanel } from "./features/drivers/TemplatesPanel.js";
import { ShiftPanel } from "./features/shifts/ShiftPanel.js";
import { CallIntakePanel } from "./features/calls/CallIntakePanel.js";
import { CallPoolPanel } from "./features/calls/CallPoolPanel.js";

function statusText(status: ConnectionStatus): string {
  return status === "online" ? "Connected" : status === "offline" ? "Offline" : "Connecting";
}

function StatusPill({ label, status }: { label: string; status: ConnectionStatus }) {
  return (
    <span className={`status-pill status-${status}`}>
      <span className="status-dot" aria-hidden="true" />
      <span>{label}: {statusText(status)}</span>
    </span>
  );
}

export default function App() {
  const [state, setState] = useState<DispatchState | null>(null);
  const [serverStatus, setServerStatus] = useState<ConnectionStatus>("connecting");
  const [socketStatus, setSocketStatus] = useState<ConnectionStatus>("connecting");
  const [serverMode, setServerMode] = useState<HealthResponse["mode"]>("development");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refreshState = useCallback(async () => {
    try {
      const nextState = await dispatchApi.loadState();
      setState(nextState);
      setServerStatus("online");
      setErrorMessage(null);
      return nextState;
    } catch (error) {
      setServerStatus("offline");
      setErrorMessage(error instanceof Error ? error.message : "Could not load saved board data.");
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const checkServer = async () => {
      try {
        const response = await fetch("/api/health");
        if (!response.ok) throw new Error("Health check failed");
        const health = (await response.json()) as HealthResponse;
        if (active) {
          setServerMode(health.mode);
          setServerStatus("online");
        }
      } catch {
        if (active) setServerStatus("offline");
      }
    };

    const initialLoad = window.setTimeout(() => void refreshState().catch(() => undefined), 0);
    void checkServer();
    const interval = window.setInterval(() => void checkServer(), 10_000);
    const socket = io({ autoConnect: true, reconnection: true });
    const onConnect = () => {
      setSocketStatus("online");
      void refreshState().catch(() => undefined);
    };
    const onDisconnect = () => setSocketStatus("offline");
    const onReconnectAttempt = () => setSocketStatus("connecting");
    const onStateChanged = () => void refreshState().catch(() => undefined);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onDisconnect);
    socket.on("state:changed", onStateChanged);
    socket.io.on("reconnect_attempt", onReconnectAttempt);

    return () => {
      active = false;
      window.clearTimeout(initialLoad);
      window.clearInterval(interval);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onDisconnect);
      socket.off("state:changed", onStateChanged);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.disconnect();
    };
  }, [refreshState]);

  const runMutation = async <T,>(label: string, action: () => Promise<T>): Promise<T> => {
    setPending(label);
    setErrorMessage(null);
    setNotice(null);
    try {
      const result = await action();
      await refreshState();
      setNotice("Saved to this computer.");
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "The change could not be saved.";
      setErrorMessage(message);
      throw error;
    } finally {
      setPending(null);
    }
  };

  const saveSettings = (settings: SettingsInput) => runMutation("settings", () => dispatchApi.saveSettings(settings)).then(() => undefined);
  const createDriver = (input: CreateDriverInput) => runMutation("driver:create", () => dispatchApi.createDriver(input)).then(() => undefined);
  const updateDriver = (id: string, input: UpdateDriverInput) => runMutation(`driver:${id}`, () => dispatchApi.updateDriver(id, input)).then(() => undefined);
  const createVehicle = (input: CreateVehicleInput) => runMutation("vehicle:create", () => dispatchApi.createVehicle(input)).then(() => undefined);
  const updateVehicle = (id: string, input: UpdateVehicleInput) => runMutation(`vehicle:${id}`, () => dispatchApi.updateVehicle(id, input)).then(() => undefined);
  const startShift = (assignments: Assignment[]) => runMutation("shift:start", () => dispatchApi.startShift(assignments)).then(() => undefined);
  const updateRoster = (shiftId: string, expectedRevision: number, assignments: Assignment[]) =>
    runMutation("shift:roster", () => dispatchApi.updateRoster(shiftId, { expectedRevision, assignments })).then(() => undefined);
  const addCall = (input: CreateCallInput) => runMutation("call:create", () => dispatchApi.createCall(input)).then(() => undefined);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">RD</div>
          <div>
            <p className="eyebrow">LOCAL DISPATCH WORKSPACE</p>
            <h1>Roadside Dispatch Board</h1>
          </div>
        </div>
        <div className="topbar-meta">
          <span className="local-badge">LOCAL ONLY</span>
          <StatusPill label="Server" status={serverStatus} />
          <StatusPill label="Socket" status={socketStatus} />
          <span className="mode-label">{serverMode}</span>
        </div>
      </header>

      <section className="shift-strip" aria-label="Shift status">
        <div className="shift-status">
          <span className={`shift-indicator ${state?.currentShift ? "shift-active" : ""}`} aria-hidden="true" />
          <div>
            <span className="eyebrow">SHIFT STATUS</span>
            <strong>{state?.currentShift ? `Active · started ${new Date(state.currentShift.startedAt).toLocaleString()}` : "No active shift"}</strong>
          </div>
        </div>
        <p>{state?.currentShift ? `${state.currentShift.assignments.length} drivers on the roster` : "Select drivers and vehicles to begin today's shift."}</p>
        <span className="board-revision">{state?.currentShift ? `ROSTER REV ${state.currentShift.revision}` : "ROSTER · READY"}</span>
      </section>

      {errorMessage && <div className="feedback-banner error-banner" role="alert">{errorMessage}</div>}
      {notice && <div className="feedback-banner success-banner" role="status">{notice}</div>}

      {loading && !state ? (
        <section className="panel loading-panel" aria-live="polite">Loading local settings and roster…</section>
      ) : state ? (
        <>
          <div className="stage3-workspace-grid">
            <CallIntakePanel hasActiveShift={Boolean(state.currentShift)} busy={pending === "call:create"} onAdd={addCall} />
            <CallPoolPanel calls={state.calls} />
            <div className="stage3-shift-column">
              <ShiftPanel
                drivers={state.drivers}
                vehicles={state.vehicles}
                shift={state.currentShift}
                pending={pending}
                onStart={startShift}
                onUpdateRoster={(shift, assignments) => updateRoster(shift.id, shift.revision, assignments)}
              />
            </div>
          </div>
          <details className="configuration-details">
            <summary>Settings and reusable driver / vehicle templates</summary>
            <div className="workspace-grid configuration-grid">
              <SettingsPanel key={state.settings.updatedAt} settings={state.settings} busy={pending === "settings"} onSave={saveSettings} />
              <TemplatesPanel
                drivers={state.drivers}
                vehicles={state.vehicles}
                pending={pending}
                onCreateDriver={createDriver}
                onUpdateDriver={updateDriver}
                onCreateVehicle={createVehicle}
                onUpdateVehicle={updateVehicle}
              />
            </div>
          </details>
        </>
      ) : (
        <section className="panel loading-panel">
          <h2>Local server unavailable</h2>
          <p>Saved settings and shift data could not be loaded.</p>
          <button className="secondary-button" type="button" onClick={() => void refreshState().catch(() => undefined)}>Retry</button>
        </section>
      )}

      <section className="scope-note" aria-label="Stage scope">
        <span className="scope-mark" aria-hidden="true">i</span>
        <p>Calls are saved as unassigned records for the active shift. Driver assignment, queues, lifecycle actions, and recommendations arrive in later stages.</p>
      </section>
      <footer className="app-footer">
        <span>V1 · LOCAL HOST · 127.0.0.1</span>
        <span>Shift roster and reusable settings are saved in SQLite.</span>
      </footer>
    </main>
  );
}
