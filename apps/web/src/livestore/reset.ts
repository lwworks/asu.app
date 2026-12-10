const RESET_FLAG = "asu-livestore-reset";

/**
 * Clears the local LiveStore data of the current org on the next boot and
 * reloads. Everything synced is pulled again from the server.
 *
 * Runs through LiveStore's own `resetPersistence`, which also shuts down
 * other tabs of the store, so it works while the store is running.
 */
export const requestDatabaseReset = () => {
  try {
    sessionStorage.setItem(RESET_FLAG, "1");
  } catch {
    // Without sessionStorage the reload alone has to do
  }
  window.location.reload();
};

/** Read once per page load; true if a reset was requested before the reload. */
export const databaseResetRequested = (() => {
  try {
    const requested = sessionStorage.getItem(RESET_FLAG) !== null;
    sessionStorage.removeItem(RESET_FLAG);
    return requested;
  } catch {
    return false;
  }
})();
