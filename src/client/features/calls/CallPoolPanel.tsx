import { useState } from "react";
import type { CallRecord } from "../../../shared/domain/calls.js";

interface CallPoolPanelProps {
  calls: CallRecord[];
}

export function CallPoolPanel({ calls }: CallPoolPanelProps) {
  const [copyMessage, setCopyMessage] = useState<string | null>(null);

  const copyAddress = async (address: string, label: string) => {
    try {
      await navigator.clipboard.writeText(address);
      setCopyMessage(`${label} copied.`);
    } catch {
      setCopyMessage("Clipboard access failed. Select and copy the address manually.");
    }
  };

  return (
    <section className="panel call-pool-panel" aria-labelledby="call-pool-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">CURRENT SHIFT</p>
          <h2 id="call-pool-heading">Unassigned Calls</h2>
        </div>
        <span className="count-badge">{calls.length} calls</span>
      </div>
      <p className="panel-intro">Calls remain unassigned until a later stage adds explicit dispatch controls.</p>
      {copyMessage && <p className="copy-feedback" role="status">{copyMessage}</p>}
      {calls.length === 0 ? (
        <div className="call-pool-empty">
          <span className="empty-ring" aria-hidden="true">—</span>
          <h3>No calls in the pool</h3>
          <p>Reviewed calls added during this shift will appear here.</p>
        </div>
      ) : (
        <div className="call-card-list">
          {calls.map((call) => (
            <article className={`call-card ${call.emergency ? "call-card-emergency" : ""}`} key={call.id}>
              <div className="call-card-header">
                <div>
                  <p className="eyebrow">{call.externalCallId ?? `LOCAL-${call.id.slice(0, 8).toUpperCase()}`}</p>
                  <h3>{call.serviceCode} · {call.serviceType}</h3>
                </div>
                <div className="call-badges">
                  <span className={`source-badge source-${call.source.toLowerCase()}`}>{call.source}</span>
                  {call.emergency && <span className="emergency-badge">EMERGENCY / RED</span>}
                </div>
              </div>
              {call.workType && <p className="call-work-type">Work type: {call.workType}</p>}
              <dl className="call-details">
                {call.vehicleDescription && <><dt>Vehicle</dt><dd>{call.vehicleDescription}</dd></>}
                <dt>Drivetrain</dt>
                <dd>{call.drivetrain}{call.drivetrain === "Unknown" && <span className="warning-inline"> · verify before dispatch</span>}</dd>
                <dt>Pickup</dt><dd>{call.pickupAddress}</dd>
                {call.dropoffAddress && <><dt>Drop-off</dt><dd>{call.dropoffAddress}</dd></>}
                {call.notes && <><dt>Notes</dt><dd>{call.notes}</dd></>}
              </dl>
              <div className="call-card-flags">
                {call.tightClearance && <span className="constraint-badge">Tight clearance</span>}
                {call.highway && <span className="constraint-badge">Highway involved</span>}
                <span className="unassigned-badge">UNASSIGNED</span>
              </div>
              <div className="address-copy-actions">
                <button className="text-button" type="button" onClick={() => void copyAddress(call.pickupAddress, "Pickup address")}>Copy pickup</button>
                {call.dropoffAddress && <button className="text-button" type="button" onClick={() => void copyAddress(call.dropoffAddress!, "Drop-off address")}>Copy drop-off</button>}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
