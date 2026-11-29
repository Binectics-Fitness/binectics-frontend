/**
 * Plain words for a log page that could not read or write. apiClient reports a
 * dead connection as "Failed to fetch" (or a browser-specific variant); that is
 * not for a member to read.
 */
export const UNREACHABLE = "Could not reach Binectics. Check your connection and try again.";

export function isUnreachable(message: string | undefined | null): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return !!message && /failed to fetch|networkerror|load failed|network request failed/i.test(message);
}

/** The message to show: a connection problem in plain words, else the API's own. */
export function friendlyLoadError(message: string | undefined | null, fallback: string): string {
  if (isUnreachable(message)) return UNREACHABLE;
  return message || fallback;
}

export const OFFLINE_SAVE = "You are offline. What you typed is still here. Save when you are back online.";
