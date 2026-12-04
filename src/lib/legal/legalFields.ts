/**
 * What the Admin > Legal details form asks for: one entry per owner-supplied
 * fact in the API's field list (binectics-api src/legal-profile/
 * legal-profile.fields.ts), with the plain words the owner reads. `help` says
 * what the value is used for in the public policy. A field here that the API
 * does not know is refused on save, so keep the keys in step with the API.
 */
export type LegalFieldKind = "text" | "long" | "email" | "date" | "int" | "bool";

export interface LegalFieldConfig {
  key: string;
  label: string;
  kind: LegalFieldKind;
  required: boolean;
  help: string;
  placeholder?: string;
  maxLength?: number;
}

export type LegalGroupId = "company" | "contacts" | "data" | "processors" | "terms" | "review";

export interface LegalGroupConfig {
  id: LegalGroupId;
  title: string;
  description: string;
  fields: LegalFieldConfig[];
}

export const LEGAL_GROUPS: LegalGroupConfig[] = [
  {
    id: "company",
    title: "Company",
    description: "Who operates Binectics. Named in the privacy policy and as the other party in the terms.",
    fields: [
      { key: "legal_name", label: "Registered company name", kind: "text", required: true, maxLength: 200,
        help: "Shown as the operator of Binectics and the data controller, in the privacy policy and the terms." },
      { key: "rc_number", label: "RC number", kind: "text", required: true, maxLength: 50, placeholder: "RC 0000000",
        help: "Your Corporate Affairs Commission registration number. Shown beside the company name." },
      { key: "registered_address", label: "Registered address", kind: "long", required: true, maxLength: 500,
        help: "The registered office. Shown in the privacy policy and the terms." },
    ],
  },
  {
    id: "contacts",
    title: "Contacts and DPO",
    description: "Who people write to about their data. The DPO is named in section 01 of the privacy policy.",
    fields: [
      { key: "dpo_name", label: "DPO name or firm", kind: "text", required: true, maxLength: 200,
        help: "Your Data Protection Officer, or the firm appointed as one." },
      { key: "dpo_email", label: "DPO email", kind: "email", required: true, maxLength: 200,
        help: "Where people reach the DPO. Shown as a mail link." },
      { key: "dpo_postal_address", label: "DPO postal address", kind: "long", required: true, maxLength: 500,
        help: "A postal address for the DPO, shown with the email." },
      { key: "ndpc_registration", label: "NDPC registration", kind: "text", required: true, maxLength: 300,
        placeholder: "Registered, number 0000, or: not registered",
        help: "Your status with the Nigeria Data Protection Commission and the number, if registered. Say so if you are not registered." },
      { key: "rights_response_time", label: "Response time for data requests", kind: "text", required: true, maxLength: 100,
        placeholder: "30 days",
        help: "How long you take to answer an access, correction or deletion request. Counsel confirms the legal limit." },
      { key: "privacy_email", label: "Privacy email (optional)", kind: "email", required: false, maxLength: 200,
        help: "Where privacy questions go. Left empty, the page uses privacy@binectics.com." },
      { key: "support_email", label: "Support email (optional)", kind: "email", required: false, maxLength: 200,
        help: "Where refund and payment problems go. Left empty, the page uses help@binectics.com." },
    ],
  },
  {
    id: "data",
    title: "Data and hosting",
    description: "Where data lives, how long it is kept, and who may use Binectics. Sections 08, 09 and 11 of the privacy policy.",
    fields: [
      { key: "hosting_regions", label: "Production hosting region(s)", kind: "text", required: true, maxLength: 300,
        placeholder: "e.g. the Azure region your production API runs in",
        help: "The cloud region(s) where production data is stored. The dev API's region is not the production one." },
      { key: "transfer_mechanism", label: "Cross-border transfer basis", kind: "long", required: true, maxLength: 1000,
        help: "Why moving data out of Nigeria is lawful (for example adequacy or contract safeguards). Counsel confirms this." },
      { key: "retention_payment_records", label: "Keep payment and invoice records for", kind: "text", required: true, maxLength: 200,
        placeholder: "e.g. 6 years", help: "The period Nigerian tax law requires. Shown in the retention table." },
      { key: "retention_messages", label: "Keep messages for", kind: "text", required: true, maxLength: 200,
        help: "How long messages stay after a conversation ends. Shown in the retention table." },
      { key: "retention_verification_docs", label: "Keep provider verification documents for", kind: "text", required: true, maxLength: 200,
        help: "How long ID and credential documents stay after review. Shown in the retention table." },
      { key: "retention_backups", label: "Keep backups for", kind: "text", required: true, maxLength: 200,
        placeholder: "e.g. 35 days", help: "How long deleted data can still sit in backups. Shown in the retention table." },
      { key: "min_age", label: "Minimum age", kind: "int", required: true,
        help: "The youngest person allowed to create an account, 13 to 99. Under 18 needs a parent's consent in Nigeria; counsel confirms." },
      { key: "marketing_emails", label: "Send marketing emails?", kind: "bool", required: true,
        help: "Whether Binectics will send marketing email. Changes the lawful-basis table. Service emails are separate." },
    ],
  },
  {
    id: "processors",
    title: "Processors",
    description: "The services that handle people's data for Binectics. Confirm each one you really use and where it runs.",
    fields: [
      { key: "email_provider", label: "Email delivery provider", kind: "text", required: true, maxLength: 200,
        help: "The service that sends Binectics email. Listed under 'Who we share it with'." },
      { key: "other_processors", label: "Other processors (optional)", kind: "long", required: false, maxLength: 1000,
        help: "Anything not in the list below, one per line with what it does. Added to the sharing section." },
    ],
  },
  {
    id: "terms",
    title: "Terms",
    description: "The commercial facts in the terms of service: plans, refunds, liability and disputes.",
    fields: [
      { key: "plan_pricing_note", label: "Plan prices and trial length", kind: "long", required: true, maxLength: 500,
        help: "How the terms point to prices and any trial, for example 'see the pricing page; 14-day trial'." },
      { key: "price_change_notice", label: "Notice before a price change", kind: "text", required: true, maxLength: 200,
        placeholder: "e.g. 30 days", help: "How much notice providers get before a new price applies at renewal." },
      { key: "plan_refund_policy", label: "Plan-fee refund policy", kind: "long", required: true, maxLength: 1000,
        help: "When a provider's plan fee is refunded, beyond what the law requires." },
      { key: "liability_cap", label: "Liability cap", kind: "long", required: true, maxLength: 500,
        help: "The most Binectics is liable for to one user. Counsel confirms it is enforceable." },
      { key: "governing_law", label: "Governing law", kind: "text", required: true, maxLength: 200,
        help: "The law that governs the terms, for example the Federal Republic of Nigeria." },
      { key: "dispute_venue", label: "Courts or arbitration venue", kind: "long", required: true, maxLength: 500,
        help: "Where disputes are heard. Counsel confirms." },
    ],
  },
  {
    id: "review",
    title: "Review",
    description: "Record counsel's sign-off and set what the public pages say. A policy cannot be published while anything above is missing.",
    fields: [
      { key: "effective_date", label: "Effective date", kind: "date", required: true,
        help: "The date these documents take effect. Shown beside each document's name." },
    ],
  },
];

export const LEGAL_FIELDS: LegalFieldConfig[] = LEGAL_GROUPS.flatMap((g) => g.fields);
export const LEGAL_FIELD_BY_KEY = new Map(LEGAL_FIELDS.map((f) => [f.key, f]));

/** A readable name for a `missing` entry: a field label or `processor:<key>`. */
export function missingLabel(entry: string, processorName: (key: string) => string): string {
  if (entry.startsWith("processor:")) return `${processorName(entry.slice("processor:".length))} (confirm)`;
  if (entry === "counsel_reviewed_by") return "Counsel name";
  if (entry === "counsel_reviewed_on") return "Counsel review date";
  return LEGAL_FIELD_BY_KEY.get(entry)?.label ?? entry;
}

/** Which group a `missing` entry belongs to, to count what is left per section. */
export function groupOfKey(entry: string): LegalGroupId {
  if (entry.startsWith("processor:")) return "processors";
  if (entry.startsWith("counsel_")) return "review";
  return LEGAL_GROUPS.find((g) => g.fields.some((f) => f.key === entry))?.id ?? "review";
}
