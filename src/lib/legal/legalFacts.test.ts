import { describe, expect, it, beforeEach, vi } from "vitest";
import type { PublicLegalProfile } from "@/lib/api/legalProfile";
import { LEGAL_FIELDS } from "./legalFields";
import { formatLegalDate, isPublished, missingRequired, resolveFacts, versionLabel } from "./legalFacts";
import { getLegalProfileForPage, resetLastGoodLegalProfile } from "./publicLegalProfile";

const FILLED = Object.fromEntries(
  LEGAL_FIELDS.map((f) => [f.key, f.kind === "bool" ? false : f.kind === "int" ? 16 : f.kind === "date" ? "2026-12-15" : "x"]),
);

const processors = ["paystack", "posthog"].map((key) => ({
  key,
  name: key,
  category: key === "paystack" ? "payments" : "analytics",
  purpose: "p",
  consent_only: false,
  region: "EU",
  confirmed: true,
}));

function profile(over: Partial<PublicLegalProfile> = {}): PublicLegalProfile {
  return {
    status: "published",
    version: 3,
    updated_at: null,
    reviewed_on: "2026-12-10",
    values: { ...FILLED },
    processors,
    missing: [],
    ...over,
  };
}

describe("resolveFacts", () => {
  it("shows published only for a complete, confirmed profile", () => {
    const facts = resolveFacts(profile());
    expect(isPublished(facts)).toBe(true);
    expect(facts.reviewedOn).toBe("2026-12-10");
    expect(versionLabel(facts)).toBe("In force 15 December 2026");
  });

  it("refuses published when a required value is missing, even if the API said published", () => {
    const facts = resolveFacts(profile({ values: { ...FILLED, rc_number: null } }));
    expect(isPublished(facts)).toBe(false);
    expect(facts.status).toBe("in_review");
    expect(facts.reviewedOn).toBeNull();
    expect(versionLabel(facts)).toBe("Draft");
  });

  it("refuses published when the API lists something missing or a processor is unconfirmed", () => {
    expect(isPublished(resolveFacts(profile({ missing: ["processor:azure"] })))).toBe(false);
    expect(
      isPublished(resolveFacts(profile({ processors: [{ ...processors[0], confirmed: false }, processors[1]] }))),
    ).toBe(false);
  });

  it("an optional gap does not block", () => {
    const facts = resolveFacts(profile({ values: { ...FILLED, privacy_email: null, other_processors: null } }));
    expect(isPublished(facts)).toBe(true);
  });

  it("a draft stays a draft and keeps its values", () => {
    const facts = resolveFacts(profile({ status: "draft", reviewed_on: null }));
    expect(facts.status).toBe("draft");
    expect(facts.values.legal_name).toBe("x");
  });

  it("no profile at all is an unavailable draft, never published", () => {
    const facts = resolveFacts(null);
    expect(facts.unavailable).toBe(true);
    expect(isPublished(facts)).toBe(false);
    expect(missingRequired(facts.values).length).toBeGreaterThan(20);
  });
});

describe("formatLegalDate", () => {
  it("formats a plain date without a time zone shift", () => {
    expect(formatLegalDate("2026-01-01")).toBe("1 January 2026");
  });
  it("leaves odd input alone", () => {
    expect(formatLegalDate("soon")).toBe("soon");
    expect(formatLegalDate(null)).toBeNull();
  });
});

describe("getLegalProfileForPage", () => {
  beforeEach(() => resetLastGoodLegalProfile());
  const ok = (p: PublicLegalProfile) =>
    vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, data: p }), { status: 200 }));

  it("returns the fresh profile", async () => {
    const res = await getLegalProfileForPage(ok(profile()));
    expect(res.stale).toBe(false);
    expect(res.profile?.status).toBe("published");
  });

  it("falls back to the last good profile, flagged stale, when the API fails", async () => {
    await getLegalProfileForPage(ok(profile({ status: "draft" })));
    const down = vi.fn().mockRejectedValue(new Error("down"));
    const res = await getLegalProfileForPage(down);
    expect(res.stale).toBe(true);
    expect(res.profile?.status).toBe("draft");
  });

  it("a 500 or a malformed body is a failure, not a profile", async () => {
    const res500 = vi.fn().mockResolvedValue(new Response("nope", { status: 500 }));
    expect((await getLegalProfileForPage(res500)).profile).toBeNull();
    const bad = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { status: "published" } }), { status: 200 }));
    expect((await getLegalProfileForPage(bad)).profile).toBeNull();
  });

  it("with nothing cached and the API down, returns null (the page shows a draft)", async () => {
    const res = await getLegalProfileForPage(vi.fn().mockRejectedValue(new Error("down")));
    expect(res).toEqual({ profile: null, stale: false });
  });
});
