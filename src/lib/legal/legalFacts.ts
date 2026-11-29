import type { LegalStatus, LegalValue, LegalValues, PublicLegalProfile } from "@/lib/api/legalProfile";
import { LEGAL_FIELDS } from "./legalFields";

/** What the public policy pages render from: the profile, made safe to show. */
export interface LegalFacts {
  /**
   * What the page may CLAIM. "published" only when the API says so AND every
   * required value is present here too; anything else shows the draft notice
   * and "to be confirmed" markers.
   */
  status: LegalStatus;
  /** True when the profile could not be loaded at all (API down, nothing cached). */
  unavailable: boolean;
  values: LegalValues;
  processors: PublicLegalProfile["processors"];
  /** YYYY-MM-DD, only when published. */
  reviewedOn: string | null;
}

const REQUIRED = LEGAL_FIELDS.filter((f) => f.required).map((f) => f.key);

const blank = (v: LegalValue | undefined) => v === null || v === undefined || v === "";

/** Required keys that have no value. */
export function missingRequired(values: LegalValues): string[] {
  return REQUIRED.filter((k) => blank(values[k]));
}

/**
 * Turns the API's public profile (or its absence) into what the pages show.
 * The API refuses to publish with a gap and reports an in_review profile as
 * such; this checks again so a bad response can never put "published" on a
 * page that still has a hole.
 */
export function resolveFacts(profile: PublicLegalProfile | null): LegalFacts {
  if (!profile || typeof profile !== "object" || !profile.values) {
    return { status: "draft", unavailable: true, values: {}, processors: [], reviewedOn: null };
  }
  const processors = Array.isArray(profile.processors) ? profile.processors : [];
  const complete =
    missingRequired(profile.values).length === 0 &&
    (profile.missing ?? []).length === 0 &&
    processors.length > 0 &&
    processors.every((p) => p.confirmed);
  const status: LegalStatus = profile.status === "published" && !complete ? "in_review" : profile.status;
  return {
    status,
    unavailable: false,
    values: profile.values,
    processors,
    reviewedOn: status === "published" ? profile.reviewed_on : null,
  };
}

export const isPublished = (facts: LegalFacts): boolean => facts.status === "published";

/** "2026-12-15" -> "15 December 2026"; anything else is returned as given. */
export function formatLegalDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** The label under each document tab. */
export function versionLabel(facts: LegalFacts): string {
  if (isPublished(facts)) {
    const d = formatLegalDate(typeof facts.values.effective_date === "string" ? facts.values.effective_date : null);
    return d ? `In force ${d}` : "In force";
  }
  return "Draft";
}
