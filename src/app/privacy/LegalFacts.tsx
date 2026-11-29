"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { LegalFacts } from "@/lib/legal/legalFacts";

const EMPTY: LegalFacts = { status: "draft", unavailable: true, values: {}, processors: [], reviewedOn: null };

const FactsContext = createContext<LegalFacts>(EMPTY);

export function LegalFactsProvider({ facts, children }: { facts: LegalFacts; children: ReactNode }) {
  return <FactsContext.Provider value={facts}>{children}</FactsContext.Provider>;
}

export const useLegalFacts = () => useContext(FactsContext);

/**
 * A value the owner has not supplied yet. Visible, readable by a screen
 * reader, and only ever reached while the policy is a draft (the page never
 * claims "published" with a gap, see resolveFacts).
 */
export function ToBeConfirmed() {
  return (
    <mark
      data-legal-marker="to-be-confirmed"
      className="font-mono text-[12.5px] rounded-(--r-1) px-1"
      style={{ background: "var(--warn-soft)", color: "var(--warn-ink)" }}
    >
      to be confirmed
    </mark>
  );
}

const blank = (v: unknown) => v === null || v === undefined || v === "";

/** One owner-supplied fact, inline: its value, or the marker. */
export function F({ k, mail }: { k: string; mail?: boolean }) {
  const { values } = useLegalFacts();
  const v = values[k];
  if (blank(v)) return <ToBeConfirmed />;
  const text = String(v);
  return mail ? <MailLink address={text} /> : <>{text}</>;
}

function MailLink({ address }: { address: string }) {
  return (
    <a href={`mailto:${address}`} className="font-mono text-[14px] underline underline-offset-2" style={{ color: "var(--ink)" }}>
      {address}
    </a>
  );
}

const DEFAULT_EMAIL = { privacy: "privacy@binectics.com", support: "help@binectics.com" } as const;

/** The privacy or support address: the owner's if set, else the long-standing one. */
export function Email({ kind }: { kind: keyof typeof DEFAULT_EMAIL }) {
  const { values } = useLegalFacts();
  const own = values[kind === "privacy" ? "privacy_email" : "support_email"];
  return <MailLink address={blank(own) ? DEFAULT_EMAIL[kind] : String(own)} />;
}

/** The marketing-email row of the lawful-basis table. */
export function MarketingBasis() {
  const { values } = useLegalFacts();
  const v = values.marketing_emails;
  if (v === true) return <>Your consent</>;
  if (v === false) return <>Not applicable: we do not send marketing emails</>;
  return (
    <>
      Your consent, if we send marketing emails: <ToBeConfirmed />
    </>
  );
}

/** Where PostHog is hosted, as the owner confirmed it. */
export function PostHogRegion() {
  const { processors } = useLegalFacts();
  const region = processors.find((p) => p.key === "posthog")?.region;
  return blank(region) ? <ToBeConfirmed /> : <>{region}</>;
}

/**
 * The "who we share it with" list, from the processors the owner confirmed.
 * An unconfirmed one is still named (so the draft shows what it will say) with
 * the marker beside it; it can never stay unconfirmed in a published policy.
 */
export function ProcessorList() {
  const { processors, values, status } = useLegalFacts();
  const published = status === "published";
  const li = (label: string, body: ReactNode) => (
    <li>
      <strong style={{ color: "var(--ink)", fontWeight: 500 }}>{label}</strong>. {body}
    </li>
  );
  const shown = (p: (typeof processors)[number]) => published && !p.confirmed ? false : true;
  const payment = processors.filter((p) => p.category === "payments" && shown(p));
  const services = processors.filter((p) => p.category !== "payments" && shown(p));
  const other = typeof values.other_processors === "string" ? values.other_processors.trim() : "";
  return (
    <>
      {payment.map((p) => (
        <li key={p.key}>
          <strong style={{ color: "var(--ink)", fontWeight: 500 }}>{p.name}</strong>. {p.purpose}.
          {!p.confirmed && <> <ToBeConfirmed /></>}
        </li>
      ))}
      {li(
        "Service providers who run Binectics for us",
        <>
          {services.map((p, i) => (
            <span key={p.key}>
              {i > 0 ? ", " : ""}
              {p.name} ({p.purpose.charAt(0).toLowerCase() + p.purpose.slice(1)}
              {p.region ? `, hosted in ${p.region}` : ""}
              {p.consent_only ? ", only if you accept analytics" : ""})
              {!p.confirmed && <> <ToBeConfirmed /></>}
            </span>
          ))}
          {services.length > 0 ? ", " : ""}
          <F k="email_provider" /> (email){other ? `, and ${other.replace(/\s*\n\s*/g, "; ")}` : ""}. They act on our instructions under contract.
        </>,
      )}
    </>
  );
}
