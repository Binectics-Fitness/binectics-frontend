import type { PublicLegalProfile } from "@/lib/api/legalProfile";
import { serverApiBaseUrl } from "@/lib/api/upstream";

/** Pages re-fetch at most this often (the API also caches for a minute). */
export const LEGAL_REVALIDATE_SECONDS = 300;
const REQUEST_TIMEOUT_MS = 5_000;

type Fetch = typeof fetch;

/** The last profile this server instance read successfully. */
let lastGood: PublicLegalProfile | null = null;

/** For tests. */
export function resetLastGoodLegalProfile(): void {
  lastGood = null;
}

/**
 * The public legal profile, or null when the API cannot be reached. Never
 * throws: the policy pages must render when the API is down.
 */
export async function fetchPublicLegalProfile(fetchImpl: Fetch = fetch): Promise<PublicLegalProfile | null> {
  try {
    const res = await fetchImpl(`${serverApiBaseUrl()}/legal-profile`, {
      headers: { Accept: "application/json" },
      next: { revalidate: LEGAL_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: PublicLegalProfile | null };
    const data = body?.data;
    if (!data || typeof data !== "object" || typeof data.values !== "object" || !data.status) return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * What the page renders from: the fresh profile, else the last good one this
 * server read (flagged stale so the page can say so), else null (the page
 * then shows a clear "could not load" draft, never a published claim).
 */
export async function getLegalProfileForPage(
  fetchImpl: Fetch = fetch,
): Promise<{ profile: PublicLegalProfile | null; stale: boolean }> {
  const fresh = await fetchPublicLegalProfile(fetchImpl);
  if (fresh) {
    lastGood = fresh;
    return { profile: fresh, stale: false };
  }
  return { profile: lastGood, stale: lastGood !== null };
}
