/** Browser push services that may receive a reminder. Any other host is rejected. */
const allowedHost = (host: string) =>
  host === "fcm.googleapis.com"
  || host === "updates.push.services.mozilla.com"
  || host === "push.apple.com" || host.endsWith(".push.apple.com")
  || host === "notify.windows.com" || host.endsWith(".notify.windows.com");

/**
 * True when this is a real browser push URL. A signed-in student can otherwise save any https
 * address, and the reminder job would POST to it.
 */
export function isPushEndpoint(endpoint: string) {
  if (endpoint.length === 0 || endpoint.length > 1000) return false;
  let url: URL;
  try { url = new URL(endpoint); } catch { return false; }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  if (url.port && url.port !== "443") return false;
  return allowedHost(url.hostname.toLowerCase());
}
