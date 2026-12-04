import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import type {
  ConnectionStatus,
  HealthResponse,
  MockDriverLane,
  MockRecommendation,
} from "../shared/domain/dispatch.js";

const mockDrivers: MockDriverLane[] = [
  {
    id: "mock-driver-01",
    label: "Driver Mock 01",
    vehicle: "Truck 21",
    truckType: "Flatbed",
    status: "Available",
    locationLabel: "Mock station location",
  },
  {
    id: "mock-driver-02",
    label: "Driver Mock 02",
    vehicle: "Truck 22",
    truckType: "Wheel-Lift",
    status: "Busy",
    locationLabel: "Mock pickup area",
  },
  {
    id: "mock-driver-03",
    label: "Driver Mock 03",
    vehicle: "Truck 23",
    truckType: "Light Service",
    status: "Available",
    locationLabel: "Mock station location",
  },
];

const mockRecommendations: MockRecommendation[] = [
  {
    id: "mock-call-1001",
    rank: 1,
    callLabel: "DEMO-1001 · T6 Tow",
    summary: "Sample candidate · route not checked",
    state: "Provisional mock",
  },
  {
    id: "mock-call-1002",
    rank: 2,
    callLabel: "DEMO-1002 · T3 Battery",
    summary: "Sample candidate · route not checked",
    state: "Provisional mock",
  },
];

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
  const [serverStatus, setServerStatus] = useState<ConnectionStatus>("connecting");
  const [socketStatus, setSocketStatus] = useState<ConnectionStatus>("connecting");
  const [serverMode, setServerMode] = useState<HealthResponse["mode"]>("development");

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

    void checkServer();
    const interval = window.setInterval(() => void checkServer(), 10_000);
    const socket = io({ autoConnect: true, reconnection: true });
    const onConnect = () => setSocketStatus("online");
    const onDisconnect = () => setSocketStatus("offline");
    const onReconnectAttempt = () => setSocketStatus("connecting");

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onDisconnect);
    socket.io.on("reconnect_attempt", onReconnectAttempt);

    return () => {
      active = false;
      window.clearInterval(interval);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onDisconnect);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.disconnect();
    };
  }, []);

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
          <span className="demo-badge">SYNTHETIC MOCK DATA</span>
          <StatusPill label="Server" status={serverStatus} />
          <StatusPill label="Socket" status={socketStatus} />
          <span className="mode-label">{serverMode}</span>
        </div>
      </header>

      <section className="shift-strip" aria-label="Shift status">
        <div className="shift-status">
          <span className="shift-indicator" aria-hidden="true" />
          <div>
            <span className="eyebrow">SHIFT STATUS</span>
            <strong>Stage 1 shell · No active shift</strong>
          </div>
        </div>
        <p>Operational data and shift controls arrive in a later stage.</p>
        <span className="board-revision">BOARD · DEMO</span>
      </section>

      <div className="dashboard-grid">
        <section className="panel call-panel" aria-labelledby="new-call-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">INTAKE</p>
              <h2 id="new-call-heading">New Call</h2>
            </div>
            <span className="step-label">01</span>
          </div>
          <div className="section-rule" />
          <div className="placeholder-card">
            <div className="placeholder-icon" aria-hidden="true">＋</div>
            <h3>AAA Paste Parser</h3>
            <p>Call intake and privacy-safe parsing are introduced in Stage 3.</p>
            <span className="future-label">NOT ACTIVE IN STAGE 1</span>
          </div>
          <div className="privacy-note">
            <span aria-hidden="true">●</span>
            <p>No call text is collected or stored in this scaffold.</p>
          </div>
          <div className="panel-footnote">Add a call · parser and call pool come later</div>
        </section>

        <section className="panel lanes-panel" aria-labelledby="lanes-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">FLEET OVERVIEW</p>
              <h2 id="lanes-heading">Live Driver Lanes</h2>
            </div>
            <span className="count-badge">{mockDrivers.length} mock lanes</span>
          </div>
          <div className="section-rule" />
          <div className="driver-list">
            {mockDrivers.map((driver) => (
              <article className="driver-card" key={driver.id}>
                <div className="driver-card-top">
                  <div>
                    <h3>{driver.label}</h3>
                    <p>{driver.vehicle} <span className="bullet-separator">·</span> {driver.truckType}</p>
                  </div>
                  <span className={`availability availability-${driver.status.toLowerCase()}`}>
                    {driver.status}
                  </span>
                </div>
                <div className="driver-location">
                  <span className="location-dot" aria-hidden="true" />
                  <span>{driver.locationLabel}</span>
                  <span className="mock-tag">MOCK</span>
                </div>
              </article>
            ))}
          </div>
          <div className="lane-caption">
            <span className="caption-line" />
            <span>Driver setup and live assignment controls come in later stages.</span>
          </div>
        </section>

        <section className="panel recommendations-panel" aria-labelledby="recommendations-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">DECISION SUPPORT</p>
              <h2 id="recommendations-heading">Recommendations</h2>
            </div>
            <span className="sparkle-mark" aria-hidden="true">✳</span>
          </div>
          <div className="section-rule" />
          <div className="recommendation-notice">
            <span className="notice-mark" aria-hidden="true">i</span>
            <p>Sample cards only. No ETA is calculated or implied.</p>
          </div>
          <div className="recommendation-list">
            {mockRecommendations.map((recommendation) => (
              <article className="recommendation-card" key={recommendation.id}>
                <div className="rank">{String(recommendation.rank).padStart(2, "0")}</div>
                <div className="recommendation-copy">
                  <h3>{recommendation.callLabel}</h3>
                  <p>{recommendation.summary}</p>
                  <span className="provisional-label">{recommendation.state}</span>
                </div>
              </article>
            ))}
          </div>
          <div className="panel-footnote">Ranking logic and manual route inputs come later</div>
        </section>
      </div>

      <footer className="app-footer">
        <span>V1 · LOCAL HOST SHELL</span>
        <span>LAN access will be configured in a later stage.</span>
      </footer>
    </main>
  );
}
