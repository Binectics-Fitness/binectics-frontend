"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminDashboardShell } from "@/components/ds/AdminDashboardShell";
import { AsyncSpinner, Chip, DSCard, Eyebrow, PageHeader, ProgressBar, StatusPill, Toggle } from "@/components/ds";
import { toast } from "@/components/Toast";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { AdminPermission } from "@/lib/admin/permissions";
import {
  legalProfileKeys,
  legalProfileService,
  type AdminLegalProfile,
  type LegalHistoryRow,
  type LegalStatus,
} from "@/lib/api/legalProfile";
import { LEGAL_GROUPS, missingLabel, type LegalFieldConfig, type LegalGroupConfig } from "@/lib/legal/legalFields";
import {
  draftCompleteness,
  draftFromProfile,
  isDirty,
  reviewBody,
  reviewDirty,
  valuesBody,
  valuesDirty,
  type LegalDraft,
} from "@/lib/legal/legalForm";

const inputClass = "w-full rounded-(--r-2) px-3.5 text-[14px] disabled:opacity-60";
const inputStyle = { background: "var(--bg)", border: "1px solid var(--border-2)", color: "var(--ink)" } as const;

const STATUS_LABEL: Record<LegalStatus, string> = { draft: "Draft", in_review: "In review", published: "Published" };
const STATUS_TONE = { draft: "neutral", in_review: "warn", published: "success" } as const;

/**
 * Admin: the facts the public privacy policy, terms and cookie policy state
 * (GET/PUT /admin/legal-profile, PUT /admin/legal-profile/review). The owner
 * fills them in here instead of in code; counsel's sign-off and the status
 * (draft, in review, published) are recorded in the Review section. The API
 * refuses to publish while anything required is missing.
 */
export default function LegalDetailsClient() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const canWrite = useAdminAccess().can(AdminPermission.PLATFORM_WRITE);

  const { data, isLoading, error, refetch } = useQuery<AdminLegalProfile>({
    queryKey: legalProfileKeys.admin(),
    queryFn: async () => {
      const res = await legalProfileService.adminGet();
      if (!res.success || !res.data) throw new Error(res.message || "We couldn't load the legal details.");
      return res.data;
    },
  });
  const history = useQuery<LegalHistoryRow[]>({
    queryKey: legalProfileKeys.history(),
    queryFn: async () => {
      const res = await legalProfileService.adminHistory(10);
      if (!res.success || !res.data) throw new Error(res.message || "We couldn't load the history.");
      return res.data;
    },
  });

  const [base, setBase] = useState<LegalDraft | null>(null);
  const [draft, setDraft] = useState<LegalDraft | null>(null);
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<{ message: string; missing: string[]; stale: boolean } | null>(null);

  const adopt = useCallback((p: AdminLegalProfile) => {
    const d = draftFromProfile(p);
    setBase(d);
    setDraft(d);
    setVersion(p.version);
  }, []);

  // Load once; later refetches must not overwrite what the admin is typing.
  const adopted = useRef(false);
  useEffect(() => {
    if (data && !adopted.current) {
      adopted.current = true;
      adopt(data);
    }
  }, [data, adopt]);

  const dirty = !!draft && !!base && isDirty(draft, base);

  // Unsaved-changes guard (the shared pattern): Discard and in-app links ask
  // first; closing the tab warns through the browser.
  const pendingHref = useRef<string | null>(null);
  const onLeave = useCallback(() => {
    if (pendingHref.current) {
      const href = pendingHref.current;
      pendingHref.current = null;
      router.push(href);
    } else if (data) {
      adopt(data);
      setProblem(null);
    }
  }, [router, data, adopt]);
  const guard = useUnsavedChangesGuard(onLeave, { enabled: dirty });

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === "_blank") return;
      const href = a.getAttribute("href") ?? "";
      if (!href.startsWith("/") || href.startsWith("//")) return;
      e.preventDefault();
      e.stopPropagation();
      pendingHref.current = href;
      guard.requestClose();
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, guard]);

  const update = (fn: (d: LegalDraft) => LegalDraft) => {
    setDraft((d) => (d ? fn(d) : d));
    guard.markDirty();
  };
  const setValue = (key: string, value: string) => update((d) => ({ ...d, values: { ...d.values, [key]: value } }));
  const setProcessor = (key: string, patch: Partial<LegalDraft["processors"][number]>) =>
    update((d) => ({ ...d, processors: d.processors.map((p) => (p.key === key ? { ...p, ...patch } : p)) }));

  const completeness = useMemo(() => (draft ? draftCompleteness(draft) : null), [draft]);
  const processorName = useCallback(
    (key: string) => data?.processor_catalogue.find((p) => p.key === key)?.name ?? key,
    [data],
  );

  async function save() {
    if (!draft || !base || !data) return;
    setSaving(true);
    setProblem(null);
    let current = version;
    let latest: AdminLegalProfile | null = null;
    try {
      if (valuesDirty(draft, base)) {
        const res = await legalProfileService.save(valuesBody(draft, base, current));
        if (!res.success || !res.data) return fail(res);
        latest = res.data;
        current = res.data.version;
      }
      if (reviewDirty(draft, base)) {
        const res = await legalProfileService.review(reviewBody(draft, base, current));
        if (!res.success || !res.data) {
          // The values were saved; show them as the new baseline and keep the review edits.
          if (latest) {
            queryClient.setQueryData(legalProfileKeys.admin(), latest);
            setBase((b) => (b ? { ...draftFromProfile(latest!), status: b.status, counselBy: b.counselBy, counselOn: b.counselOn, counselNotes: b.counselNotes } : b));
            setVersion(latest.version);
          }
          return fail(res);
        }
        latest = res.data;
      }
      if (latest) {
        queryClient.setQueryData(legalProfileKeys.admin(), latest);
        void queryClient.invalidateQueries({ queryKey: legalProfileKeys.history() });
        adopt(latest);
        guard.reset();
        toast.success(
          latest.status === "published" && data.status !== "published"
            ? "Saved. The policy is published."
            : data.status === "published" && latest.status !== "published"
              ? "Saved. The policy is back in review."
              : "Legal details saved.",
        );
      }
    } finally {
      setSaving(false);
    }

    function fail(res: { status?: number; message?: string; details?: Record<string, unknown> }) {
      const missing = Array.isArray(res.details?.missing) ? (res.details!.missing as string[]) : [];
      const stale = res.status === 409;
      const message =
        res.status === 403
          ? "You need the platform:write admin permission to change legal details."
          : res.message || "We couldn't save. Try again.";
      setProblem({ message, missing, stale });
      toast.error(stale ? "These details changed elsewhere. Reload to continue." : missing.length ? "Not published: values are missing." : "Not saved.");
    }
  }

  if (isLoading || (data && !draft)) {
    return (
      <AdminDashboardShell activeItem="Legal details" crumb="Legal details">
        <AsyncSpinner />
      </AdminDashboardShell>
    );
  }
  if (error || !data || !draft || !base || !completeness) {
    return (
      <AdminDashboardShell activeItem="Legal details" crumb="Legal details">
        <div
          role="alert"
          className="rounded-(--r-3) p-4 text-[13px] flex items-center justify-between gap-3"
          style={{ background: "var(--danger-soft)", color: "var(--danger-ink)" }}
        >
          <span>{(error as Error | null)?.message ?? "We couldn't load the legal details."}</span>
          <button type="button" className="btn-ghost-v2 sm" onClick={() => void refetch()}>
            Retry
          </button>
        </div>
      </AdminDashboardShell>
    );
  }

  const editable = canWrite && !saving;
  const publishedNow = data.status === "published";

  return (
    <>
      <AdminDashboardShell activeItem="Legal details" crumb="Legal details">
        <PageHeader
          className="mb-0!"
          title="Legal details"
          subtitle={
            <span className="block max-w-[70ch]">
              The facts the public privacy policy, terms and cookie policy state about the company: who operates
              Binectics, who the DPO is, how long data is kept, and which services handle it. The policy text is fixed;
              these values are filled into it. Until a lawyer has signed it off and you publish it, the public pages
              show a draft notice and mark anything missing as &ldquo;to be confirmed&rdquo;.
            </span>
          }
        />

        {/* Completeness and status */}
        <DSCard className="p-4 sm:p-5 mt-5" >
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <span className="text-[26px] font-medium leading-none" style={{ color: "var(--ink)", letterSpacing: "-0.02em" }} data-testid="legal-meter">
                  {completeness.supplied} of {completeness.total} supplied
                </span>
              </div>
              <StatusPill tone={STATUS_TONE[data.status]} label={STATUS_LABEL[data.status]} />
            </div>
            <ProgressBar
              value={completeness.supplied}
              max={completeness.total}
              label="Legal details supplied"
              valueText={`${completeness.supplied} of ${completeness.total}`}
            />
            <p className="text-[12.5px] leading-relaxed" style={{ color: "var(--fg-3)" }}>
              {completeness.missing.length === 0
                ? "Everything required is supplied. Counsel's sign-off is the last step before publishing."
                : `${completeness.missing.length} still to supply. The policy cannot be published until they are.`}
              {data.updated_at && (
                <>
                  {" "}
                  Last saved {formatWhen(data.updated_at)}
                  {data.updated_by?.name ? ` by ${data.updated_by.name}` : ""}.
                </>
              )}
            </p>
            {!canWrite && (
              <p className="text-[12.5px]" style={{ color: "var(--fg-2)" }}>
                You can read these details. Changing them needs the platform:write admin permission.
              </p>
            )}
          </div>
        </DSCard>

        <div className="flex flex-col gap-4 mt-4" {...guard.dirtyProps}>
          {LEGAL_GROUPS.map((group) => (
            <GroupCard key={group.id} group={group} left={completeness.byGroup[group.id].left}>
              {group.fields.map((f) => (
                <FieldRow key={f.key} field={f} value={draft.values[f.key] ?? ""} onChange={(v) => setValue(f.key, v)} disabled={!editable} />
              ))}
              {group.id === "processors" && (
                <ProcessorRows draft={draft} data={data} disabled={!editable} onChange={setProcessor} />
              )}
              {group.id === "review" && (
                <ReviewFields
                  draft={draft}
                  data={data}
                  problem={problem}
                  disabled={!editable}
                  processorName={processorName}
                  onStatus={(status) => update((d) => ({ ...d, status }))}
                  onField={(patch) => update((d) => ({ ...d, ...patch }))}
                  onReload={() => {
                    adopted.current = true;
                    void refetch().then((r) => r.data && adopt(r.data));
                    setProblem(null);
                  }}
                />
              )}
            </GroupCard>
          ))}
        </div>

        <HistoryCard rows={history.data} loading={history.isLoading} failed={!!history.error} />

        {canWrite && (
          <div
            className="sticky bottom-0 -mx-1 mt-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-(--r-3)"
            style={{ background: "var(--bg)", border: "1px solid var(--border)" }}
          >
            <p className="text-[12.5px] max-w-[60ch]" style={{ color: dirty ? "var(--ink)" : "var(--fg-3)" }}>
              {dirty
                ? publishedNow && valuesDirty(draft, base)
                  ? "Unsaved changes. Saving edits to a published policy returns it to In review until counsel signs off again."
                  : "You have unsaved changes."
                : "All changes saved."}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" className="btn-ghost-v2 sm" disabled={!dirty || saving} onClick={() => guard.requestClose()}>
                Discard changes
              </button>
              <button type="button" className="btn-primary-v2 sm" disabled={!dirty || saving} onClick={() => void save()}>
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        )}
      </AdminDashboardShell>
      {guard.confirmationModal}
    </>
  );
}

function GroupCard({ group, left, children }: { group: LegalGroupConfig; left: number; children: ReactNode }) {
  return (
    <section aria-labelledby={`legal-${group.id}`} className="rounded-(--r-3) overflow-hidden" style={{ background: "var(--bg)", border: "1px solid var(--border)" }}>
      <div className="px-5 sm:px-[22px] pt-[18px] pb-3.5 flex flex-wrap items-start justify-between gap-2" style={{ borderBottom: "1px solid var(--border)" }}>
        <div className="min-w-0">
          <h2 id={`legal-${group.id}`} className="text-[16px] font-medium" style={{ color: "var(--ink)", letterSpacing: "-0.01em" }}>
            {group.title}
          </h2>
          <p className="text-[12.5px] leading-relaxed mt-1 max-w-[62ch]" style={{ color: "var(--fg-3)" }}>
            {group.description}
          </p>
        </div>
        <StatusPill tone={left === 0 ? "success" : "warn"} label={left === 0 ? "Complete" : `${left} left`} />
      </div>
      <div className="px-5 sm:px-[22px] py-5 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-5">{children}</div>
    </section>
  );
}

function FieldRow({ field, value, onChange, disabled }: { field: LegalFieldConfig; value: string; onChange: (v: string) => void; disabled: boolean }) {
  const id = `legal-field-${field.key}`;
  const wide = field.kind === "long";
  const helpId = `${id}-help`;
  return (
    <div className={`flex flex-col gap-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      <label htmlFor={field.kind === "bool" ? undefined : id} id={`${id}-label`}>
        <Eyebrow as="span">
          {field.label}
          {!field.required && <span style={{ color: "var(--fg-4)" }}> · optional</span>}
        </Eyebrow>
      </label>
      {field.kind === "bool" ? (
        <div role="group" aria-labelledby={`${id}-label`} aria-describedby={helpId} className="flex gap-2">
          <Chip label="Yes" selected={value === "yes"} disabled={disabled} onClick={() => onChange("yes")} />
          <Chip label="No" selected={value === "no"} disabled={disabled} onClick={() => onChange("no")} />
        </div>
      ) : field.kind === "long" ? (
        <textarea id={id} aria-describedby={helpId} value={value} maxLength={field.maxLength} rows={3} disabled={disabled} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} className={`${inputClass} py-2.5 leading-[1.5]`} style={inputStyle} />
      ) : (
        <input
          id={id}
          aria-describedby={helpId}
          value={value}
          maxLength={field.maxLength}
          disabled={disabled}
          type={field.kind === "email" ? "email" : field.kind === "date" ? "date" : field.kind === "int" ? "number" : "text"}
          inputMode={field.kind === "int" ? "numeric" : undefined}
          min={field.kind === "int" ? 13 : undefined}
          max={field.kind === "int" ? 99 : undefined}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          className={`${inputClass} h-10`}
          style={inputStyle}
        />
      )}
      <p id={helpId} className="text-[12px] leading-[1.5]" style={{ color: "var(--fg-3)" }}>
        {field.help}
      </p>
    </div>
  );
}

function ProcessorRows({
  draft,
  data,
  disabled,
  onChange,
}: {
  draft: LegalDraft;
  data: AdminLegalProfile;
  disabled: boolean;
  onChange: (key: string, patch: Partial<LegalDraft["processors"][number]>) => void;
}) {
  return (
    <div className="sm:col-span-2 flex flex-col gap-2">
      <Eyebrow as="span">Services that handle data for Binectics</Eyebrow>
      <p className="text-[12px] leading-[1.5]" style={{ color: "var(--fg-3)" }}>
        Switch on each one you really use, and say where it runs. The policy names every confirmed service. PostHog is
        analytics, loaded only when a person accepts it, and the policy states where it is hosted, so give its region.
      </p>
      <ul className="flex flex-col" style={{ border: "1px solid var(--border)", borderRadius: "var(--r-3)" }}>
        {draft.processors.map((p, i) => {
          const spec = data.processor_catalogue.find((c) => c.key === p.key);
          const needsRegion = p.key === "posthog";
          return (
            <li key={p.key} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_220px_auto] items-center gap-x-4 gap-y-2 px-4 py-3" style={{ borderTop: i ? "1px solid var(--border)" : "none" }}>
              <div className="min-w-0">
                <div className="text-[14px] font-medium" style={{ color: "var(--ink)" }}>{spec?.name ?? p.key}</div>
                <div className="text-[12px]" style={{ color: "var(--fg-3)" }}>
                  {spec?.purpose}
                  {spec?.consent_only ? " · only if a person accepts analytics" : ""}
                </div>
              </div>
              <div className="order-3 sm:order-none col-span-2 sm:col-span-1">
                <input
                  aria-label={`${spec?.name ?? p.key} region${needsRegion ? "" : " (optional)"}`}
                  value={p.region}
                  maxLength={100}
                  disabled={disabled}
                  onChange={(e) => onChange(p.key, { region: e.target.value })}
                  placeholder={needsRegion ? "Region, e.g. EU (required)" : "Region (optional)"}
                  className={`${inputClass} h-9 text-[13px]`}
                  style={inputStyle}
                />
              </div>
              <Toggle on={p.confirmed} label={`${spec?.name ?? p.key} confirmed`} disabled={disabled} onChange={(on) => onChange(p.key, { confirmed: on })} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ReviewFields({
  draft,
  data,
  problem,
  disabled,
  processorName,
  onStatus,
  onField,
  onReload,
}: {
  draft: LegalDraft;
  data: AdminLegalProfile;
  problem: { message: string; missing: string[]; stale: boolean } | null;
  disabled: boolean;
  processorName: (key: string) => string;
  onStatus: (s: LegalStatus) => void;
  onField: (patch: Partial<Pick<LegalDraft, "counselBy" | "counselOn" | "counselNotes">>) => void;
  onReload: () => void;
}) {
  const fieldInput = `${inputClass} h-10`;
  return (
    <>
      <div className="sm:col-span-2 flex flex-col gap-1.5">
        <Eyebrow as="span">Counsel sign-off</Eyebrow>
        <p className="text-[12px] leading-[1.5]" style={{ color: "var(--fg-3)" }}>
          Record who reviewed the exact text and when. Publishing needs both. The reviewer&apos;s name and your notes
          are never shown on the public pages.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="legal-counsel-by"><Eyebrow as="span">Reviewed by</Eyebrow></label>
        <input id="legal-counsel-by" value={draft.counselBy} maxLength={200} disabled={disabled} onChange={(e) => onField({ counselBy: e.target.value })} placeholder="Counsel or firm" className={fieldInput} style={inputStyle} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="legal-counsel-on"><Eyebrow as="span">Reviewed on</Eyebrow></label>
        <input id="legal-counsel-on" type="date" value={draft.counselOn} disabled={disabled} onChange={(e) => onField({ counselOn: e.target.value })} className={fieldInput} style={inputStyle} />
      </div>
      <div className="sm:col-span-2 flex flex-col gap-1.5">
        <label htmlFor="legal-counsel-notes"><Eyebrow as="span">Notes (admin only)</Eyebrow></label>
        <textarea id="legal-counsel-notes" value={draft.counselNotes} maxLength={2000} rows={3} disabled={disabled} onChange={(e) => onField({ counselNotes: e.target.value })} placeholder="Conditions, follow-ups, what to re-check" className={`${inputClass} py-2.5 leading-[1.5]`} style={inputStyle} />
      </div>
      <div className="sm:col-span-2 flex flex-col gap-2">
        <Eyebrow as="span">What the public pages say</Eyebrow>
        <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
          {(["draft", "in_review", "published"] as const).map((s) => (
            <Chip key={s} label={STATUS_LABEL[s]} selected={draft.status === s} disabled={disabled} onClick={() => onStatus(s)} />
          ))}
        </div>
        <p className="text-[12px] leading-[1.5] max-w-[70ch]" style={{ color: "var(--fg-3)" }}>
          Draft and In review show &ldquo;Draft: not yet reviewed&rdquo; and mark missing values. Published removes the
          notice and is refused while anything required, or the sign-off, is missing. Editing a published policy sends it
          back to In review. Currently saved as {STATUS_LABEL[data.status]}.
        </p>
      </div>
      {problem && (
        <div role="alert" className="sm:col-span-2 rounded-(--r-3) p-4 text-[13px] flex flex-col gap-2" style={{ background: "var(--danger-soft)", color: "var(--danger-ink)" }}>
          <span>{problem.message}</span>
          {problem.missing.length > 0 && (
            <ul className="list-disc pl-5" data-testid="legal-missing">
              {problem.missing.map((m) => (
                <li key={m}>{missingLabel(m, processorName)}</li>
              ))}
            </ul>
          )}
          {problem.stale && (
            <div>
              <button type="button" className="btn-ghost-v2 sm" onClick={onReload}>
                Reload the saved details
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function HistoryCard({ rows, loading, failed }: { rows?: LegalHistoryRow[]; loading: boolean; failed: boolean }) {
  return (
    <section aria-labelledby="legal-history" className="rounded-(--r-3) mt-4" style={{ background: "var(--bg)", border: "1px solid var(--border)" }}>
      <div className="px-5 sm:px-[22px] pt-[18px] pb-3.5" style={{ borderBottom: "1px solid var(--border)" }}>
        <h2 id="legal-history" className="text-[16px] font-medium" style={{ color: "var(--ink)", letterSpacing: "-0.01em" }}>
          History
        </h2>
        <p className="text-[12.5px] mt-1" style={{ color: "var(--fg-3)" }}>Who changed what and when, newest first. Kept for counsel.</p>
      </div>
      <div className="px-5 sm:px-[22px] py-4">
        {loading ? (
          <AsyncSpinner />
        ) : failed ? (
          <p className="text-[13px]" style={{ color: "var(--danger-ink)" }}>We couldn&apos;t load the history.</p>
        ) : !rows || rows.length === 0 ? (
          <p className="text-[13px]" style={{ color: "var(--fg-3)" }}>No changes yet.</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {rows.map((r) => (
              <li key={r.id} className="text-[13px] leading-[1.5]" style={{ color: "var(--fg-2)" }}>
                <span className="font-mono text-[11.5px]" style={{ color: "var(--fg-3)" }}>{formatWhen(r.created_at)}</span>{" "}
                <span style={{ color: "var(--ink)" }}>{r.actor.name ?? "An admin"}</span> changed{" "}
                {r.changes.slice(0, 6).map((c) => missingLabel(c.field.replace("processor_region:", "processor:"), (k) => k)).join(", ")}
                {r.changes.length > 6 ? ` and ${r.changes.length - 6} more` : ""}
                {r.status_before !== r.status_after ? ` · status ${STATUS_LABEL[r.status_before as LegalStatus] ?? r.status_before} to ${STATUS_LABEL[r.status_after as LegalStatus] ?? r.status_after}` : ""}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function formatWhen(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
