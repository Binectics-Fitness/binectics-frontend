"use client";

import { useEffect, useState } from "react";
import { AdminDashboardShell } from "@/components/ds/AdminDashboardShell";
import { AsyncSpinner, PageHeader, Eyebrow } from "@/components/ds";
import SearchableSelect from "@/components/SearchableSelect";
import { toast } from "@/components/Toast";
import { majorToMinor, minorToMajor } from "@/lib/money/minorMoney";
import {
  MAX_ANNUAL_DISCOUNT_PERCENT,
  annualDiscountOf,
  annualFromMonthlyMinor,
  clampAnnualDiscount,
} from "@/lib/billing/annualDiscount";
import { formatCurrency } from "@/utils/format";
import { writeErrorMessage } from "@/lib/currencies/helpers";
import {
  adminService,
  type AdminPlan,
  type AdminPlanPrice,
  type CreateAdminPlan,
  type UpdateAdminPlan,
} from "@/lib/api/admin";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { AdminPermission } from "@/lib/admin/permissions";

type QuotaKey =
  | "max_active_members"
  | "max_membership_plans"
  | "max_staff_members"
  | "max_listings";

type FeatureKey =
  | "forms_enabled"
  | "classes_enabled"
  | "loyalty_enabled"
  | "api_access_enabled"
  | "analytics_enabled"
  | "consultations_enabled"
  | "journals_enabled"
  | "qr_checkin_enabled"
  | "white_label_enabled"
  | "custom_domain_enabled"
  | "branded_email_enabled"
  | "exercise_library_enabled"
  | "program_updates_enabled"
  | "meal_plan_updates_enabled"
  | "paid_content_enabled"
  | "health_auto_tasks_enabled";

const QUOTAS: { key: QuotaKey; label: string }[] = [
  { key: "max_active_members", label: "Active members" },
  { key: "max_membership_plans", label: "Membership plans" },
  { key: "max_staff_members", label: "Staff seats" },
  { key: "max_listings", label: "Listings" },
];

const FEATURES: { key: FeatureKey; label: string }[] = [
  { key: "forms_enabled", label: "Forms (PAR-Q, waivers)" },
  { key: "classes_enabled", label: "Class schedule" },
  // loyalty_enabled is retired: loyalty is each provider's own opt-in on
  // every tier (Settings → Loyalty), so the plan no longer switches it.
  { key: "api_access_enabled", label: "API access" },
  { key: "analytics_enabled", label: "Analytics" },
  { key: "consultations_enabled", label: "Consultations" },
  { key: "journals_enabled", label: "Client journals" },
  { key: "qr_checkin_enabled", label: "QR check-in" },
  { key: "white_label_enabled", label: "White-label branding" },
  { key: "custom_domain_enabled", label: "Custom domain" },
  { key: "branded_email_enabled", label: "Branded email" },
  { key: "exercise_library_enabled", label: "Exercise library (illustrated picker)" },
  { key: "program_updates_enabled", label: "Update clients on a program" },
  { key: "meal_plan_updates_enabled", label: "Update clients on a meal plan" },
  { key: "paid_content_enabled", label: "Paid content (sell plans and programs)" },
  { key: "health_auto_tasks_enabled", label: "Health-app auto-tick tasks" },
];

const EDITABLE_KEYS: (keyof UpdateAdminPlan)[] = [
  "name",
  "is_active",
  ...QUOTAS.map((q) => q.key),
  ...FEATURES.map((f) => f.key),
];


// The backend's tier enum — plan codes are NOT free-form (the tier threads
// through checkout, billing status and quota enforcement), so creation is
// limited to canonical tiers missing from the catalog.
const CANONICAL_TIERS = ["free", "pro", "enterprise"] as const;

function emptyPlan(code: string, sortOrder: number): CreateAdminPlan {
  return {
    code,
    name: code.charAt(0).toUpperCase() + code.slice(1),
    is_active: true,
    sort_order: sortOrder,
    max_active_members: null,
    max_membership_plans: null,
    max_staff_members: null,
    max_listings: null,
    analytics_enabled: false,
    consultations_enabled: false,
    journals_enabled: false,
    qr_checkin_enabled: false,
    white_label_enabled: false,
    custom_domain_enabled: false,
    branded_email_enabled: false,
    exercise_library_enabled: true,
    program_updates_enabled: true,
    meal_plan_updates_enabled: true,
    paid_content_enabled: true,
    health_auto_tasks_enabled: true,
    forms_enabled: true,
    classes_enabled: false,
    loyalty_enabled: false,
    api_access_enabled: false,
  };
}

function isDirty(draft: AdminPlan, original: AdminPlan): boolean {
  return EDITABLE_KEYS.some((k) => draft[k as keyof AdminPlan] !== original[k as keyof AdminPlan]);
}

function editablePatch(draft: AdminPlan): UpdateAdminPlan {
  const patch: UpdateAdminPlan = {};
  for (const k of EDITABLE_KEYS) {
    // @ts-expect-error — keys are a known subset of AdminPlan
    patch[k] = draft[k as keyof AdminPlan];
  }
  return patch;
}

export default function AdminPlansPage() {
  // Plans, prices and tiers change with billing:write. Without it the page
  // is a read-only view: the fields are disabled (hiding them would hide the
  // plan itself) and the save, price and create actions are left out.
  const canEdit = useAdminAccess().can(AdminPermission.BILLING_WRITE);
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [drafts, setDrafts] = useState<Record<string, AdminPlan>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [creating, setCreating] = useState<CreateAdminPlan | null>(null);
  const [createBusy, setCreateBusy] = useState(false);

  const missingTiers = CANONICAL_TIERS.filter(
    (t) => !plans.some((p) => p.code === t),
  );

  // ── Market prices: what checkout actually charges. No price row for a
  // tier/market/interval = hosted checkout 404s and the billing page
  // can't render an amount — this editor is the only way to set them.
  const [prices, setPrices] = useState<AdminPlanPrice[]>([]);
  const [priceDraft, setPriceDraft] = useState<{
    plan_code: string;
    market_code: string;
    interval: "month" | "year";
    currency: string;
    amount_major: string;
    overage_major: string;
    gateway_plan_code: string;
    /** Annual discount %, yearly prices only. Blank = no discount. */
    discount_percent: string;
    /** Provider type the price is for; "ALL" is the shared price. */
    audience: string;
    /** Whether providers can buy at this price. Carried through an edit, never reset. */
    is_active: boolean;
  } | null>(null);
  const [priceBusy, setPriceBusy] = useState(false);
  // Currencies a provider plan can be billed in right now (provider_billing
  // is an admin-only use, so it comes from the admin list, not /currencies).
  const [billingCurrencies, setBillingCurrencies] = useState<{ label: string; value: string }[] | null>(null);

  useEffect(() => {
    let active = true;
    const kick = window.setTimeout(() => {
      void adminService.listPlanPrices().then((res) => {
        if (active && res.success && res.data) setPrices(res.data);
      });
      void adminService.listCurrencies().then((res) => {
        if (!active) return;
        setBillingCurrencies(
          res.success && res.data
            ? res.data
                .filter((c) => c.effective?.provider_billing?.selectable)
                .map((c) => ({ label: `${c.code}, ${c.name}`, value: c.code }))
            : [],
        );
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(kick);
    };
  }, []);

  async function savePrice() {
    if (!priceDraft || priceBusy) return;
    const amount = Number(priceDraft.amount_major);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a positive amount.");
      return;
    }
    // Overage is required for a paid price — a seat cap with no per-seat rate is
    // a hard cap, which is what the seat model replaces. This form only opens
    // for paid tiers, so it is always required here; the API enforces it too.
    const overage = Number(priceDraft.overage_major);
    if (!Number.isFinite(overage) || overage <= 0) {
      toast.error("Enter a positive per-seat overage rate.");
      return;
    }
    if (!priceDraft.currency) {
      toast.error("Choose a currency this price can be billed in.");
      return;
    }
    setPriceBusy(true);
    try {
      const res = await adminService.upsertPlanPrice({
        plan_code: priceDraft.plan_code,
        market_code: priceDraft.market_code.trim().toUpperCase() || "GLOBAL",
        audience: priceDraft.audience || "ALL",
        interval: priceDraft.interval,
        currency: priceDraft.currency.trim().toUpperCase(),
        amount_minor: majorToMinor(amount, priceDraft.currency),
        overage_per_seat_minor: majorToMinor(overage, priceDraft.currency),
        // The "Save N%" providers see. Yearly prices only; the API refuses
        // one on a monthly price, so a monthly save always sends 0.
        discount_percent:
          priceDraft.interval === "year" ? clampAnnualDiscount(priceDraft.discount_percent) : 0,
        is_active: priceDraft.is_active,
        // A Paystack plan code makes the charge recurring; omitted =
        // one-shot payment (tier still activates, but never renews). On an
        // edit, a cleared code sends an empty list, which the API stores, so
        // the price goes back to one-shot rather than silently keeping the
        // old code.
        ...(priceDraft.gateway_plan_code.trim()
          ? {
              gateway_prices: [
                {
                  gateway: "paystack",
                  external_price_id: priceDraft.gateway_plan_code.trim(),
                  is_primary_for_market: true,
                },
              ],
            }
          : existingPriceFor(prices, priceDraft)?.gateway_prices?.length
            ? { gateway_prices: [] }
            : {}),
      });
      if (res.success && res.data) {
        const saved = res.data;
        setPrices((prev) => [
          ...prev.filter(
            (x) =>
              !(
                x.plan_code === saved.plan_code &&
                x.market_code === saved.market_code &&
                x.interval === saved.interval &&
                audienceOf(x) === audienceOf(saved)
              ),
          ),
          saved,
        ]);
        setPriceDraft(null);
        toast.success("Price saved.");
      } else {
        toast.error(writeErrorMessage(res, "Couldn't save the price."));
      }
    } catch {
      toast.error("Couldn't save the price.");
    } finally {
      setPriceBusy(false);
    }
  }

  async function removePrice(id: string) {
    const res = await adminService.deletePlanPrice(id);
    if (res.success) {
      setPrices((prev) => prev.filter((x) => x._id !== id));
      toast.success("Price removed.");
    } else {
      toast.error(res.message || "Couldn't remove the price.");
    }
  }

  async function submitCreate() {
    if (!creating || createBusy) return;
    setCreateBusy(true);
    try {
      const res = await adminService.createPlan(creating);
      if (res.success && res.data) {
        const created = res.data;
        setPlans((prev) =>
          [...prev, created].sort((a, b) => a.sort_order - b.sort_order),
        );
        setDrafts((prev) => ({ ...prev, [created._id]: { ...created } }));
        setCreating(null);
        toast.success(`${created.name} plan created.`);
      } else {
        toast.error(res.message || "Couldn't create the plan.");
      }
    } catch {
      toast.error("Couldn't create the plan.");
    } finally {
      setCreateBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      try {
        const res = await adminService.listPlans();
        if (!active) return;
        if (res.success && res.data) {
          const sorted = [...res.data].sort((a, b) => a.sort_order - b.sort_order);
          setPlans(sorted);
          setDrafts(Object.fromEntries(sorted.map((p) => [p._id, { ...p }])));
          setError(null);
        } else {
          setError(res.message || "We couldn't load the plans.");
        }
      } catch {
        if (active) setError("We couldn't load the plans. Try again shortly.");
      } finally {
        if (active) setLoading(false);
      }
    };
    const kick = window.setTimeout(() => void run(), 0);
    return () => {
      active = false;
      window.clearTimeout(kick);
    };
  }, []);

  function patchDraft(id: string, partial: Partial<AdminPlan>) {
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...partial } }));
  }

  async function save(plan: AdminPlan) {
    const draft = drafts[plan._id];
    if (!draft || savingId) return;
    setSavingId(plan._id);
    try {
      const res = await adminService.updatePlan(plan._id, editablePatch(draft));
      if (res.success && res.data) {
        setPlans((prev) => prev.map((p) => (p._id === plan._id ? res.data! : p)));
        setDrafts((prev) => ({ ...prev, [plan._id]: { ...res.data! } }));
        toast.success(`${res.data.name} saved.`);
      } else {
        toast.error(res.message || "Couldn't save the plan.");
      }
    } catch {
      toast.error("Couldn't save the plan.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <AdminDashboardShell activeItem="Plans" crumb="Plans">
      <PageHeader
        className="mb-0!"
        title="Plans & billing"
        subtitle={<span className="block max-w-[64ch]">Quotas and feature flags for each provider SaaS tier. Leave a quota blank for unlimited. Changes apply to future enforcement immediately; existing subscriptions keep their tier.</span>}
      />

      {error ? (
        <div className="rounded-(--r-3) p-4 text-[13px]" style={{ background: "var(--danger-soft)", border: "1px solid oklch(0.92 0.05 25)", color: "var(--danger-ink)" }}>
          <div className="font-medium">Couldn&apos;t load plans</div>
          <div className="mt-1" style={{ color: "var(--ink)" }}>{error}</div>
        </div>
      ) : null}

      {loading ? (
        <AsyncSpinner size="page" label="Loading plans" />
      ) : (
        <div className="flex flex-col gap-4">
          {plans.map((plan) => {
            const draft = drafts[plan._id] ?? plan;
            const dirty = isDirty(draft, plan);
            const saving = savingId === plan._id;
            return (
              <section
                key={plan._id}
                className="rounded-(--r-3) p-5"
                style={{ background: "var(--bg)", border: "1px solid var(--border)" }}
              >
                <fieldset disabled={!canEdit} className="contents">
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <input
                      value={draft.name}
                      aria-label={`${plan.code} plan name`}
                      onChange={(e) => patchDraft(plan._id, { name: e.target.value })}
                      className="text-[18px] font-medium rounded-(--r-2) px-2 py-1"
                      style={{ color: "var(--ink)", background: "var(--bg)", border: "1px solid transparent" }}
                      onFocus={(e) => (e.currentTarget.style.border = "1px solid var(--border-2)")}
                      onBlur={(e) => (e.currentTarget.style.border = "1px solid transparent")}
                    />
                    <span className="font-mono text-[10px] uppercase tracking-wider rounded-(--r-1) px-1.5 py-0.5" style={{ background: "var(--bg-2)", color: "var(--fg-3)", border: "1px solid var(--border)" }}>
                      {plan.code}
                    </span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer text-[13px]" style={{ color: "var(--fg-2)" }}>
                    <input
                      type="checkbox"
                      checked={draft.is_active}
                      onChange={(e) => patchDraft(plan._id, { is_active: e.target.checked })}
                    />
                    Active (selectable by providers)
                  </label>
                </div>

                {/* Quotas */}
                <div className="mt-4">
                  <Eyebrow>Quotas</Eyebrow>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-2">
                    {QUOTAS.map((q) => {
                      const val = draft[q.key];
                      return (
                        <div key={q.key} className="flex flex-col gap-1">
                          <label htmlFor={`${plan._id}-${q.key}`} className="text-[12px]" style={{ color: "var(--fg-2)" }}>{q.label}</label>
                          <input
                            id={`${plan._id}-${q.key}`}
                            type="number"
                            min={0}
                            value={val === null || val === undefined ? "" : val}
                            placeholder="Unlimited"
                            onChange={(e) =>
                              patchDraft(plan._id, {
                                // Round: the API's @IsInt() rejects decimals.
                                [q.key]: e.target.value === "" ? null : Math.max(0, Math.round(Number(e.target.value) || 0)),
                              } as Partial<AdminPlan>)
                            }
                            className="rounded-(--r-2) px-3 py-2 text-[14px]"
                            style={{ border: "1px solid var(--border-2)", color: "var(--ink)", background: "var(--bg)", fontVariantNumeric: "tabular-nums" }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[11.5px] mt-1.5" style={{ color: "var(--fg-4)" }}>Blank = unlimited.</p>
                </div>

                {/* Features */}
                <div className="mt-4">
                  <Eyebrow>Features</Eyebrow>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-2">
                    {FEATURES.map((f) => (
                      <label key={f.key} className="flex items-center gap-2 cursor-pointer text-[13.5px]" style={{ color: "var(--ink)" }}>
                        <input
                          type="checkbox"
                          checked={Boolean(draft[f.key])}
                          onChange={(e) => patchDraft(plan._id, { [f.key]: e.target.checked } as Partial<AdminPlan>)}
                        />
                        {f.label}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Pricing — checkout charges these rows */}
                <Eyebrow className="mt-5 mb-2">
                  Pricing {plan.code === "free" ? "(free tier needs none)" : ""}
                </Eyebrow>
                <div className="flex flex-col gap-1.5">
                  {prices
                    .filter((pr) => pr.plan_code === plan.code)
                    .map((pr) => (
                      <div key={pr._id} className="flex flex-wrap items-center gap-3 rounded-(--r-2) px-3 py-2" style={{ background: "var(--bg-2)" }}>
                        <Eyebrow as="span">{pr.market_code}</Eyebrow>
                        <span className="text-[13px] font-medium" style={{ color: "var(--ink)", fontVariantNumeric: "tabular-nums" }}>
                          {formatCurrency(minorToMajor(pr.amount_minor, pr.currency), pr.currency)}
                        </span>
                        <span className="text-[12px]" style={{ color: "var(--fg-3)" }}>/ {pr.interval}</span>
                        {pr.interval === "year" && annualDiscountOf(pr) !== null && (
                          <span className="text-[12px]" style={{ color: "var(--fg-2)" }} title="Annual discount providers see">
                            Providers see &ldquo;Save {annualDiscountOf(pr)}%&rdquo;
                          </span>
                        )}
                        {pr.overage_per_seat_minor != null && (
                          <span className="text-[12px]" style={{ color: "var(--fg-3)", fontVariantNumeric: "tabular-nums" }} title="Per-seat overage rate">
                            +{formatCurrency(minorToMajor(pr.overage_per_seat_minor, pr.currency), pr.currency)}/seat over cap
                          </span>
                        )}
                        <span className="font-mono text-[10px] uppercase" style={{ color: pr.gateway_prices?.length ? "var(--signal-ink)" : "var(--fg-4)" }}>
                          {pr.gateway_prices?.length ? "recurring" : "one-shot"}
                        </span>
                        {!pr.is_active && <span className="font-mono text-[10px] uppercase" style={{ color: "var(--danger-ink)" }}>inactive</span>}
                        {audienceOf(pr) !== "ALL" && (
                          <span className="font-mono text-[10px] uppercase" style={{ color: "var(--fg-3)" }}>{audienceOf(pr)}</span>
                        )}
                        {canEdit && (
                          <>
                            <button type="button" className="ml-auto text-[12px] underline underline-offset-2" style={{ color: "var(--fg-3)", background: "none", border: "none", cursor: "pointer" }} onClick={() => setPriceDraft(draftFromPrice(pr))}>
                              Edit
                            </button>
                            <button type="button" className="text-[12px] underline underline-offset-2" style={{ color: "var(--fg-3)", background: "none", border: "none", cursor: "pointer" }} onClick={() => void removePrice(pr._id)}>
                              Remove
                            </button>
                          </>
                        )}
                      </div>
                    ))}
                  {plan.code !== "free" && prices.filter((pr) => pr.plan_code === plan.code).length === 0 && (
                    <p className="text-[12.5px]" style={{ color: "var(--danger-ink)" }}>
                      No prices, providers cannot check out on this tier until one exists.
                    </p>
                  )}
                  {priceDraft?.plan_code === plan.code ? (
                    <div className="flex flex-wrap items-end gap-2 rounded-(--r-2) px-3 py-2.5" style={{ border: "1px dashed var(--border-2)" }}>
                      <div>
                        <div className="text-[11px] mb-1" style={{ color: "var(--fg-3)" }}>Market</div>
                        <input value={priceDraft.market_code} onChange={(e) => setPriceDraft({ ...priceDraft, market_code: e.target.value })} className="h-8 w-24 rounded-(--r-2) border border-border bg-bg px-2 font-mono text-[12px] uppercase text-ink" />
                      </div>
                      <div>
                        <div className="text-[11px] mb-1" style={{ color: "var(--fg-3)" }}>Amount (major units)</div>
                        <input type="number" min={0} value={priceDraft.amount_major} onChange={(e) => setPriceDraft({ ...priceDraft, amount_major: e.target.value })} className="h-8 w-28 rounded-(--r-2) border border-border bg-bg px-2 text-[13px] text-ink" />
                      </div>
                      <div>
                        <div className="text-[11px] mb-1" style={{ color: "var(--fg-3)" }} title="Charged per seat beyond the plan's cap. Without it the cap is hard.">Overage / seat (major units)</div>
                        <input type="number" min={0} value={priceDraft.overage_major} onChange={(e) => setPriceDraft({ ...priceDraft, overage_major: e.target.value })} placeholder="e.g. 500" className="h-8 w-28 rounded-(--r-2) border border-border bg-bg px-2 text-[13px] text-ink" />
                      </div>
                      <div>
                        <div className="text-[11px] mb-1" style={{ color: "var(--fg-3)" }}>Currency</div>
                        <div className="w-44">
                          <SearchableSelect
                            value={priceDraft.currency}
                            onChange={(v) => setPriceDraft({ ...priceDraft, currency: v })}
                            options={billingCurrencies ?? []}
                            loading={billingCurrencies === null}
                            placeholder={billingCurrencies && billingCurrencies.length === 0 ? "None can be billed" : "Choose"}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] mb-1" style={{ color: "var(--fg-3)" }}>Paystack plan code (optional, enables auto-renewal)</div>
                        <input value={priceDraft.gateway_plan_code} onChange={(e) => setPriceDraft({ ...priceDraft, gateway_plan_code: e.target.value })} placeholder="PLN_xxxx" className="h-8 w-32 rounded-(--r-2) border border-border bg-bg px-2 font-mono text-[12px] text-ink" />
                      </div>
                      <div>
                        <div className="text-[11px] mb-1" style={{ color: "var(--fg-3)" }}>Interval</div>
                        <SearchableSelect
                          value={priceDraft.interval}
                          onChange={(v) => {
                            const next = { ...priceDraft, interval: v as "month" | "year" };
                            const saved = existingPriceFor(prices, next);
                            setPriceDraft(
                              next.interval === "year" && next.discount_percent === "" && saved && annualDiscountOf(saved) !== null
                                ? { ...next, discount_percent: String(annualDiscountOf(saved)) }
                                : next,
                            );
                          }}
                          options={[{ label: "month", value: "month" }, { label: "year", value: "year" }]}
                        />
                      </div>
                      {priceDraft.interval === "year" && (
                        <div>
                          <div className="text-[11px] mb-1" style={{ color: "var(--fg-3)" }}>Annual discount % (0 to {MAX_ANNUAL_DISCOUNT_PERCENT})</div>
                          <input
                            type="number"
                            min={0}
                            max={MAX_ANNUAL_DISCOUNT_PERCENT}
                            step={1}
                            value={priceDraft.discount_percent}
                            placeholder="e.g. 20"
                            aria-label="Annual discount percent"
                            onChange={(e) => {
                              const raw = e.target.value;
                              const monthly = monthlyPriceFor(prices, priceDraft);
                              // The yearly amount follows the discount: twelve
                              // monthly payments, less the discount. The admin can
                              // still type a different amount afterwards.
                              const derived =
                                monthly && raw !== ""
                                  ? String(minorToMajor(annualFromMonthlyMinor(monthly.amount_minor, clampAnnualDiscount(raw)), monthly.currency))
                                  : priceDraft.amount_major;
                              setPriceDraft({ ...priceDraft, discount_percent: raw, amount_major: derived });
                            }}
                            className="h-8 w-24 rounded-(--r-2) border border-border bg-bg px-2 text-[13px] text-ink"
                          />
                        </div>
                      )}
                      {priceDraft.interval === "year" && (
                        <AnnualDiscountHint prices={prices} draft={priceDraft} />
                      )}
                      <label className="flex items-center gap-2 text-[12.5px] self-end h-8" style={{ color: "var(--fg-2)" }}>
                        <input
                          type="checkbox"
                          checked={priceDraft.is_active}
                          onChange={(e) => setPriceDraft({ ...priceDraft, is_active: e.target.checked })}
                        />
                        Active (providers can buy at this price)
                      </label>
                      <PaystackAmountWarning prices={prices} draft={priceDraft} />
                      <MonthlyDiscountWarning prices={prices} draft={priceDraft} />
                      <button type="button" className="btn-primary-v2 sm" disabled={priceBusy} onClick={() => void savePrice()}>
                        {priceBusy ? "Saving…" : "Save price"}
                      </button>
                      <button type="button" className="btn-ghost-v2 sm" onClick={() => setPriceDraft(null)}>Cancel</button>
                    </div>
                  ) : (
                    canEdit && plan.code !== "free" && (
                      <button
                        type="button"
                        className="btn-ghost-v2 sm self-start"
                        onClick={() => setPriceDraft({ plan_code: plan.code, market_code: "GLOBAL", interval: "month", currency: billingCurrencies?.length === 1 ? billingCurrencies[0].value : "", amount_major: "", overage_major: "", gateway_plan_code: "", discount_percent: "", audience: "ALL", is_active: true })}
                      >
                        Add price
                      </button>
                    )
                  )}
                </div>

                </fieldset>
                {/* Actions */}
                {canEdit && (
                <div className="flex items-center justify-end gap-3 mt-5">
                  {dirty && !saving && (
                    <button
                      type="button"
                      onClick={() => setDrafts((prev) => ({ ...prev, [plan._id]: { ...plan } }))}
                      className="btn-ghost-v2 sm"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void save(plan)}
                    disabled={!dirty || saving}
                    className="btn-primary-v2 sm disabled:opacity-40"
                  >
                    {saving ? "Saving…" : "Save changes"}
                  </button>
                </div>
                )}
              </section>
            );
          })}

          {canEdit && missingTiers.length > 0 && !creating && (
            <section
              className="rounded-(--r-3) p-5 flex flex-wrap items-center justify-between gap-3"
              style={{ background: "var(--bg)", border: "1px dashed var(--border-2)" }}
            >
              <div>
                <div className="text-[14.5px] font-medium" style={{ color: "var(--ink)" }}>
                  Missing tier{missingTiers.length === 1 ? "" : "s"}: {missingTiers.join(", ")}
                </div>
                <p className="text-[12.5px] mt-1 max-w-[52ch]" style={{ color: "var(--fg-3)" }}>
                  Plan codes are fixed to the canonical tiers, the tier flows
                  through checkout and quota enforcement, but a tier missing
                  from this environment can be created here.
                </p>
              </div>
              <div className="flex gap-2">
                {missingTiers.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="btn-ghost-v2 sm"
                    onClick={() => setCreating(emptyPlan(t, plans.length))}
                  >
                    Create {t}
                  </button>
                ))}
              </div>
            </section>
          )}

          {creating && (
            <section
              className="rounded-(--r-3) p-5"
              style={{ background: "var(--bg)", border: "1px solid var(--border-2)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <input
                    value={creating.name}
                    aria-label="New plan name"
                    onChange={(e) => setCreating({ ...creating, name: e.target.value })}
                    className="text-[18px] font-medium rounded-(--r-2) px-2 py-1"
                    style={{ color: "var(--ink)", background: "var(--bg)", border: "1px solid var(--border-2)" }}
                  />
                  <span className="font-mono text-[10px] uppercase tracking-wider rounded-(--r-1) px-1.5 py-0.5" style={{ background: "var(--bg-2)", color: "var(--fg-3)", border: "1px solid var(--border)" }}>
                    {creating.code}
                  </span>
                </div>
                <label className="flex items-center gap-2 cursor-pointer text-[13px]" style={{ color: "var(--fg-2)" }}>
                  <input
                    type="checkbox"
                    checked={creating.is_active}
                    onChange={(e) => setCreating({ ...creating, is_active: e.target.checked })}
                  />
                  Active (selectable by providers)
                </label>
              </div>

              <Eyebrow className="mt-5 mb-2">Quotas</Eyebrow>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {QUOTAS.map((q) => (
                  <div key={q.key}>
                    <div className="text-[12.5px] mb-1" style={{ color: "var(--fg-2)" }}>{q.label}</div>
                    <input
                      type="number"
                      min={0}
                      value={creating[q.key] ?? ""}
                      placeholder="Unlimited"
                      onChange={(e) =>
                        setCreating({
                          ...creating,
                          [q.key]: e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                      className="h-9 w-full rounded-(--r-2) border border-border bg-bg px-3 text-[13.5px] text-ink"
                    />
                  </div>
                ))}
              </div>
              <div className="text-[11.5px] mt-1.5" style={{ color: "var(--fg-4)" }}>Blank = unlimited.</div>

              <Eyebrow className="mt-5 mb-2">Features</Eyebrow>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {FEATURES.map((f) => (
                  <label key={f.key} className="flex items-center gap-2 cursor-pointer text-[13.5px]" style={{ color: "var(--fg-2)" }}>
                    <input
                      type="checkbox"
                      checked={creating[f.key]}
                      onChange={(e) => setCreating({ ...creating, [f.key]: e.target.checked })}
                    />
                    {f.label}
                  </label>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 mt-5">
                <button type="button" onClick={() => setCreating(null)} className="btn-ghost-v2 sm">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void submitCreate()}
                  disabled={createBusy || !creating.name.trim()}
                  className="btn-primary-v2 sm disabled:opacity-40"
                >
                  {createBusy ? "Creating…" : `Create ${creating.code} plan`}
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </AdminDashboardShell>
  );
}

type PriceDraftKey = { plan_code: string; market_code: string; currency: string; audience?: string };

/** A price row's audience; rows from before the audience axis are the shared "ALL" price. */
function audienceOf(x: { audience?: string | null }): string {
  return x.audience || "ALL";
}

/**
 * The monthly price a yearly one in the same plan, market, audience and
 * currency is measured against. Audience matters: a gym-only override must
 * not be the base for the shared yearly price, or the other way round.
 */
function monthlyPriceFor(prices: readonly AdminPlanPrice[], draft: PriceDraftKey): AdminPlanPrice | null {
  const market = draft.market_code.trim().toUpperCase() || "GLOBAL";
  const currency = draft.currency.trim().toUpperCase();
  const audience = draft.audience || "ALL";
  return (
    prices.find(
      (x) =>
        x.plan_code === draft.plan_code &&
        x.market_code === market &&
        audienceOf(x) === audience &&
        x.interval === "month" &&
        x.currency === currency &&
        x.amount_minor > 0,
    ) ?? null
  );
}

/** The saved row a draft would overwrite (same plan, market, audience and interval). */
function existingPriceFor(
  prices: readonly AdminPlanPrice[],
  draft: { plan_code: string; market_code: string; interval: string; audience?: string },
): AdminPlanPrice | null {
  const market = draft.market_code.trim().toUpperCase() || "GLOBAL";
  const audience = draft.audience || "ALL";
  return (
    prices.find(
      (x) =>
        x.plan_code === draft.plan_code &&
        x.market_code === market &&
        audienceOf(x) === audience &&
        x.interval === draft.interval,
    ) ?? null
  );
}

/** The form's values for an existing price, so "Edit" re-saves what was there. */
function draftFromPrice(pr: AdminPlanPrice) {
  const discount = pr.interval === "year" ? annualDiscountOf(pr) : null;
  return {
    plan_code: pr.plan_code,
    market_code: pr.market_code,
    interval: pr.interval,
    currency: pr.currency,
    amount_major: String(minorToMajor(pr.amount_minor, pr.currency)),
    overage_major: pr.overage_per_seat_minor != null ? String(minorToMajor(pr.overage_per_seat_minor, pr.currency)) : "",
    gateway_plan_code: pr.gateway_prices?.[0]?.external_price_id ?? "",
    discount_percent: discount !== null ? String(discount) : "",
    audience: audienceOf(pr),
    is_active: pr.is_active !== false,
  };
}

/**
 * Paystack renews a subscription at the amount on its own plan code, not at
 * ours. Changing the amount of a price that has a plan code therefore only
 * changes the first charge: say so, so the admin updates the plan on
 * Paystack (or sets a new code) as well.
 */
function PaystackAmountWarning({
  prices,
  draft,
}: {
  prices: readonly AdminPlanPrice[];
  draft: { plan_code: string; market_code: string; interval: string; audience?: string; currency: string; amount_major: string; gateway_plan_code: string };
}) {
  const code = draft.gateway_plan_code.trim();
  const saved = existingPriceFor(prices, draft);
  const savedCode = saved?.gateway_prices?.[0]?.external_price_id ?? "";
  if (saved && savedCode && !code) {
    return (
      <p className="basis-full text-[12px]" style={{ color: "var(--danger-ink)" }}>
        Saving without the Paystack plan code ({savedCode}) makes this price one-shot: it will no longer renew
        automatically. Enter the code again to keep auto-renewal.
      </p>
    );
  }
  if (!code || draft.amount_major === "") return null;
  if (!saved) return null;
  const typed = Number(draft.amount_major);
  if (!Number.isFinite(typed)) return null;
  const currency = draft.currency || saved.currency;
  if (currency.toUpperCase() === saved.currency && majorToMinor(typed, currency) === saved.amount_minor) return null;
  return (
    <p className="basis-full text-[12px]" style={{ color: "var(--danger-ink)" }}>
      This price renews through Paystack plan {code}, and Paystack charges the amount set on that plan. Changing the amount here
      does not change renewals: update the plan on Paystack, or create a new plan there and enter its code here.
    </p>
  );
}

/**
 * Plain-words check under the annual discount field: what the discount
 * makes the yearly price, and a warning when the amount typed says
 * otherwise, since providers are shown the admin's percentage either way.
 */
function AnnualDiscountHint({
  prices,
  draft,
}: {
  prices: readonly AdminPlanPrice[];
  draft: PriceDraftKey & { discount_percent: string; amount_major: string };
}) {
  const pct = clampAnnualDiscount(draft.discount_percent);
  const monthly = monthlyPriceFor(prices, draft);
  const style = { color: "var(--fg-3)" } as const;
  if (!monthly) {
    return (
      <p className="basis-full text-[12px]" style={style}>
        {draft.currency
          ? "Add a monthly price in this market and currency first, and the yearly amount will be worked out from the discount."
          : "Choose a currency to work the yearly amount out from the monthly price."}
      </p>
    );
  }
  const expected = annualFromMonthlyMinor(monthly.amount_minor, pct);
  const typed = Number(draft.amount_major);
  const typedMinor = Number.isFinite(typed) && draft.amount_major !== "" ? majorToMinor(typed, monthly.currency) : null;
  const money = (minor: number) => formatCurrency(minorToMajor(minor, monthly.currency), monthly.currency);
  return (
    <p className="basis-full text-[12px]" style={style}>
      {pct > 0
        ? `Providers will see "Save ${pct}%". 12 × ${money(monthly.amount_minor)} less ${pct}% is ${money(expected)} a year.`
        : `No annual discount: providers see no saving. 12 × ${money(monthly.amount_minor)} is ${money(expected)} a year.`}
      {typedMinor !== null && typedMinor !== expected && (
        <span className="block" style={{ color: "var(--danger-ink)" }}>
          {pct > 0
            ? `The yearly amount you entered is not ${money(expected)}. Providers are still shown "Save ${pct}%", so check the two match.`
            : typedMinor < expected
              ? "The yearly amount you entered is less than twelve months, but no discount is set, so providers are shown no saving."
              : `The yearly amount you entered is more than twelve months (${money(expected)}).`}
        </span>
      )}
    </p>
  );
}

/**
 * A monthly price edit changes what a discounted yearly price was built
 * from. When the yearly price in the same plan, market, audience and
 * currency has a discount and its amount is no longer 12 × the new monthly
 * price less that discount, say so, so the admin updates the yearly price
 * too (providers see the discount either way).
 */
function MonthlyDiscountWarning({
  prices,
  draft,
}: {
  prices: readonly AdminPlanPrice[];
  draft: PriceDraftKey & { interval: string; amount_major: string };
}) {
  if (draft.interval !== "month" || draft.amount_major === "") return null;
  const typed = Number(draft.amount_major);
  const currency = draft.currency.trim().toUpperCase();
  if (!Number.isFinite(typed) || typed <= 0 || !currency) return null;
  const yearly = existingPriceFor(prices, { ...draft, interval: "year" });
  const pct = yearly ? annualDiscountOf(yearly) : null;
  if (!yearly || pct === null || yearly.currency !== currency) return null;
  const expected = annualFromMonthlyMinor(majorToMinor(typed, currency), pct);
  if (expected === yearly.amount_minor) return null;
  const money = (minor: number) => formatCurrency(minorToMajor(minor, currency), currency);
  return (
    <p className="basis-full text-[12px]" style={{ color: "var(--danger-ink)" }}>
      The yearly price ({money(yearly.amount_minor)}) carries a {pct}% saving. With this monthly price, 12 × monthly less {pct}% is{" "}
      {money(expected)}. Update the yearly price too, or providers see a saving that no longer matches.
    </p>
  );
}
