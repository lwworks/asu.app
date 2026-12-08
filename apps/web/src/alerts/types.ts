export type AlertType =
  | "safety-team-missing"
  | "pressure-check-overdue"
  | "pressure-critical"
  /** Device-local: the browser still blocks audio until the next tap. */
  | "audio-locked";

export type AlertSeverity = "critical" | "warning";

/**
 * A condition that needs the record keeper's attention. Alerts are derived
 * from the current state and time and are never stored themselves.
 */
export type Alert = {
  /** Stable per incident, e.g. `pressure-check-overdue:{squadId}:{readingTs}`. */
  key: string;
  type: AlertType;
  severity: AlertSeverity;
  operationId: string;
  squadId?: string;
  /** The alert as a single short sentence. */
  text: string;
};

export type ActiveAlert = Alert & {
  /** Latest acknowledgement of this alert's key, if any. */
  acknowledgedAt: Date | null;
  /** Acknowledged recently: still visible, but silent. */
  muted: boolean;
};
