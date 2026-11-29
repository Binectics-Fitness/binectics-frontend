import { getLegalProfileForPage, LEGAL_REVALIDATE_SECONDS } from "@/lib/legal/publicLegalProfile";
import { resolveFacts } from "@/lib/legal/legalFacts";
import LegalPageClient from "./LegalPageClient";

/**
 * Privacy policy, terms and cookie policy (tabs are client-side, so this page
 * never reads the query string and can be cached). The owner-supplied facts
 * come from the API's public legal profile, re-read at most every five
 * minutes; if the API is down the last good copy is shown, or a clear draft
 * notice. It never fails the build over a missing value.
 */
export const revalidate = LEGAL_REVALIDATE_SECONDS;

export default async function PrivacyPage() {
  const { profile, stale } = await getLegalProfileForPage();
  return <LegalPageClient facts={resolveFacts(profile)} stale={stale} />;
}
