/**
 * Reloads tabs that still run an older build once a tab with a newer build
 * opens. Otherwise an old tab can stay the LiveStore leader and fail on
 * events it doesn't know yet.
 */
const CHANNEL = "asu-app-version";
const RELOADED_FOR = "asu-reloaded-for-build";

export const watchAppVersion = () => {
  if (typeof BroadcastChannel === "undefined") return;
  const build = __APP_BUILD__;
  const channel = new BroadcastChannel(CHANNEL);

  channel.onmessage = (event: MessageEvent<unknown>) => {
    const other = event.data;
    if (typeof other !== "number") return;
    if (other > build) {
      // Only once per newer build, in case the reload still serves this one
      try {
        if (sessionStorage.getItem(RELOADED_FOR) === String(other)) return;
        sessionStorage.setItem(RELOADED_FOR, String(other));
      } catch {
        return;
      }
      window.location.reload();
    } else if (other < build) {
      // Tell the older tab about this build
      channel.postMessage(build);
    }
  };

  channel.postMessage(build);
};
