import { describe, expect, it } from "vitest";
import type { AdminLegalProfile } from "@/lib/api/legalProfile";
import { LEGAL_FIELDS } from "./legalFields";
import { draftCompleteness, draftFromProfile, isDirty, reviewBody, valuesBody, valueToApi } from "./legalForm";

function profile(over: Partial<AdminLegalProfile> = {}): AdminLegalProfile {
  return {
    values: Object.fromEntries(LEGAL_FIELDS.map((f) => [f.key, null])),
    processors: ["paystack", "posthog"].map((key) => ({ key, confirmed: false, region: null })),
    processor_catalogue: [],
    status: "draft",
    counsel_reviewed_by: null,
    counsel_reviewed_on: null,
    counsel_notes: null,
    version: 4,
    updated_at: null,
    updated_by: null,
    completeness: { total: 0, supplied: 0, missing: [] },
    ...over,
  };
}

describe("legal form", () => {
  it("an untouched draft is clean and a fresh profile is 0 supplied", () => {
    const d = draftFromProfile(profile());
    expect(isDirty(d, d)).toBe(false);
    const c = draftCompleteness(d);
    expect(c.supplied).toBe(0);
    expect(c.total).toBe(LEGAL_FIELDS.filter((f) => f.required).length + 2);
  });

  it("counts supplied values live, and trims blanks", () => {
    const base = draftFromProfile(profile());
    const d = structuredClone(base);
    d.values.legal_name = "Acme Ltd";
    d.values.rc_number = "   ";
    d.values.marketing_emails = "no";
    d.processors[0].confirmed = true;
    const c = draftCompleteness(d);
    expect(c.supplied).toBe(3);
    expect(c.missing).not.toContain("legal_name");
    expect(c.missing).toContain("rc_number");
    expect(c.byGroup.company.left).toBe(2);
    expect(isDirty(d, base)).toBe(true);
  });

  it("PostHog needs a region as well as a confirmation", () => {
    const d = draftFromProfile(profile());
    d.processors[1].confirmed = true;
    expect(draftCompleteness(d).missing).toContain("processor:posthog");
    d.processors[1].region = "EU";
    expect(draftCompleteness(d).missing).not.toContain("processor:posthog");
  });

  it("sends only what changed, with typed values and the base version", () => {
    const base = draftFromProfile(profile());
    const d = structuredClone(base);
    d.values.min_age = "16";
    d.values.marketing_emails = "yes";
    d.values.legal_name = "  Acme  ";
    d.processors[1].confirmed = true;
    d.processors[1].region = "EU";
    expect(valuesBody(d, base, 4)).toEqual({
      values: { legal_name: "Acme", min_age: 16, marketing_emails: true },
      processors: [{ key: "posthog", confirmed: true, region: "EU" }],
      base_version: 4,
    });
    expect(valueToApi("legal_name", "")).toBeNull();
  });

  it("builds the review body from review fields only", () => {
    const base = draftFromProfile(profile());
    const d = structuredClone(base);
    d.status = "in_review";
    d.counselBy = " Counsel LLP ";
    expect(reviewBody(d, base, 4)).toEqual({ status: "in_review", counsel_reviewed_by: "Counsel LLP", base_version: 4 });
  });
});
