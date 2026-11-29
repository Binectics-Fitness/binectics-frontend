import type { AdminLegalProfile, LegalStatus, LegalValue, UpdateLegalProfileBody, UpdateLegalReviewBody } from "@/lib/api/legalProfile";
import { LEGAL_FIELDS, LEGAL_FIELD_BY_KEY, groupOfKey, type LegalGroupId } from "./legalFields";

/** The form's working copy: every input is a string, a bool is "yes" | "no" | "". */
export interface LegalDraft {
  values: Record<string, string>;
  processors: { key: string; confirmed: boolean; region: string }[];
  status: LegalStatus;
  counselBy: string;
  counselOn: string;
  counselNotes: string;
}

export function draftFromProfile(p: AdminLegalProfile): LegalDraft {
  const values: Record<string, string> = {};
  for (const f of LEGAL_FIELDS) {
    const v = p.values[f.key];
    values[f.key] = v === null || v === undefined ? "" : f.kind === "bool" ? (v ? "yes" : "no") : String(v);
  }
  return {
    values,
    processors: p.processors.map((x) => ({ key: x.key, confirmed: x.confirmed, region: x.region ?? "" })),
    status: p.status,
    counselBy: p.counsel_reviewed_by ?? "",
    counselOn: p.counsel_reviewed_on ?? "",
    counselNotes: p.counsel_notes ?? "",
  };
}

/** What a draft value means to the API: null for empty. */
export function valueToApi(key: string, raw: string): LegalValue {
  const kind = LEGAL_FIELD_BY_KEY.get(key)?.kind;
  const t = raw.trim();
  if (t === "") return null;
  if (kind === "bool") return t === "yes";
  if (kind === "int") return Number(t);
  return t;
}

const same = (a: string, b: string) => a.trim() === b.trim();

export function valuesDirty(a: LegalDraft, b: LegalDraft): boolean {
  if (LEGAL_FIELDS.some((f) => !same(a.values[f.key] ?? "", b.values[f.key] ?? ""))) return true;
  return a.processors.some((p, i) => p.confirmed !== b.processors[i]?.confirmed || !same(p.region, b.processors[i]?.region ?? ""));
}

export function reviewDirty(a: LegalDraft, b: LegalDraft): boolean {
  return (
    a.status !== b.status ||
    !same(a.counselBy, b.counselBy) ||
    !same(a.counselOn, b.counselOn) ||
    !same(a.counselNotes, b.counselNotes)
  );
}

export const isDirty = (a: LegalDraft, b: LegalDraft) => valuesDirty(a, b) || reviewDirty(a, b);

/** Only what changed, as the PUT body. */
export function valuesBody(draft: LegalDraft, base: LegalDraft, version: number): UpdateLegalProfileBody {
  const values: Record<string, LegalValue> = {};
  for (const f of LEGAL_FIELDS) {
    if (!same(draft.values[f.key] ?? "", base.values[f.key] ?? "")) values[f.key] = valueToApi(f.key, draft.values[f.key] ?? "");
  }
  const processors = draft.processors
    .filter((p, i) => p.confirmed !== base.processors[i]?.confirmed || !same(p.region, base.processors[i]?.region ?? ""))
    .map((p) => ({ key: p.key, confirmed: p.confirmed, region: p.region.trim() || null }));
  return { values, ...(processors.length ? { processors } : {}), base_version: version };
}

export function reviewBody(draft: LegalDraft, base: LegalDraft, version: number): UpdateLegalReviewBody {
  const body: UpdateLegalReviewBody = { base_version: version };
  if (draft.status !== base.status) body.status = draft.status;
  if (!same(draft.counselBy, base.counselBy)) body.counsel_reviewed_by = draft.counselBy.trim() || null;
  if (!same(draft.counselOn, base.counselOn)) body.counsel_reviewed_on = draft.counselOn.trim() || null;
  if (!same(draft.counselNotes, base.counselNotes)) body.counsel_notes = draft.counselNotes.trim() || null;
  return body;
}

export interface Completeness {
  total: number;
  supplied: number;
  /** Field keys, and `processor:<key>`. */
  missing: string[];
  byGroup: Record<LegalGroupId, { total: number; left: number }>;
}

/** Live completeness of the working copy (the API recomputes on save). */
export function draftCompleteness(draft: LegalDraft, requiredKeys = LEGAL_FIELDS.filter((f) => f.required).map((f) => f.key)): Completeness {
  const missing: string[] = [];
  for (const k of requiredKeys) if (draft.values[k]?.trim() === "" || draft.values[k] === undefined) missing.push(k);
  for (const p of draft.processors) {
    // PostHog's hosting region is named in the policy, so it must be given too.
    if (!p.confirmed || (p.key === "posthog" && p.region.trim() === "")) missing.push(`processor:${p.key}`);
  }
  const total = requiredKeys.length + draft.processors.length;
  const byGroup = { company: z(), contacts: z(), data: z(), processors: z(), terms: z(), review: z() } as Completeness["byGroup"];
  for (const k of requiredKeys) byGroup[groupOfKey(k)].total++;
  byGroup.processors.total += draft.processors.length;
  for (const m of missing) byGroup[groupOfKey(m)].left++;
  return { total, supplied: total - missing.length, missing, byGroup };
}

function z() {
  return { total: 0, left: 0 };
}
