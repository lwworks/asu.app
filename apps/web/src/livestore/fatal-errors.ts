/**
 * Some LiveStore leader failures (e.g. a local eventlog behind the sync
 * backend) are only logged inside the worker. The UI keeps running from the
 * persisted snapshot, but nothing gets saved anymore. The worker reports
 * them on this channel so the app can offer a reset.
 */
export const FATAL_ERROR_CHANNEL = "asu-livestore-fatal";

const FATAL_PATTERNS = [
  /backend head .* should never be greater than the local head/i,
  /unknown event definition/i,
];

export const isFatalLivestoreError = (message: string) =>
  FATAL_PATTERNS.some((pattern) => pattern.test(message));
