"use client";

/**
 * LogDetailDrawer — the full record behind a log row (workout, weight,
 * meal). The rows truncate to one line; this shows every stored field,
 * including notes and a provider's feedback. Fields with no value are left
 * out rather than shown as "-".
 */
import { useState, type ReactNode } from "react";
import { Drawer } from "@/components/ds";
import { Eyebrow } from "@/components/ds/Eyebrow";
import { ConfirmDelete } from "./records/parts";

export interface LogDetailField {
  label: string;
  value: ReactNode;
}

interface LogDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  fields: readonly LogDetailField[];
  /**
   * When set, a quiet Delete sits under the fields. It asks first (Keep it is
   * the safe default) and onDelete does the work; a refusal is shown as
   * `deleteError` and the drawer stays open.
   */
  onDelete?: () => void | Promise<void>;
  deleteTitle?: string;
  deleteBody?: string;
  deleteError?: string | null;
  /** Why this entry cannot be deleted here (e.g. it came from a health app). */
  deleteBlockedNote?: string | null;
}

export function LogDetailDrawer({
  open,
  onClose,
  title,
  fields,
  onDelete,
  deleteTitle = "Delete this entry?",
  deleteBody = "It is removed from your history. This cannot be undone.",
  deleteError,
  deleteBlockedNote,
}: LogDetailDrawerProps) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const shown = fields.filter((f) => f.value != null && f.value !== "" && f.value !== false);
  return (
    <Drawer open={open} onClose={onClose} title={title} width={420}>
      <dl className="flex flex-col gap-4 px-6 py-5">
        {shown.map((f) => (
          <div key={f.label}>
            <Eyebrow as="dt" className="mb-1">
              {f.label}
            </Eyebrow>
            <dd className="text-[14px] whitespace-pre-wrap break-words" style={{ color: "var(--ink)" }}>
              {f.value}
            </dd>
          </div>
        ))}
      </dl>
      {(onDelete || deleteBlockedNote) && (
        <div className="flex flex-col items-start gap-2 px-6 pb-6">
          {deleteError && (
            <p role="alert" className="text-[13px]" style={{ color: "var(--danger-ink)" }} data-testid="delete-error">
              {deleteError}
            </p>
          )}
          {deleteBlockedNote ? (
            <p className="text-[13px]" style={{ color: "var(--fg-3)" }}>
              {deleteBlockedNote}
            </p>
          ) : (
            <button
              type="button"
              className="text-[14px] underline underline-offset-2"
              style={{ color: "var(--danger-ink)", minHeight: 44 }}
              onClick={() => setConfirming(true)}
              data-testid="log-delete"
            >
              Delete
            </button>
          )}
        </div>
      )}
      <ConfirmDelete
        open={confirming}
        title={deleteTitle}
        body={deleteBody}
        busy={busy}
        onKeep={() => setConfirming(false)}
        onDelete={() => {
          setBusy(true);
          void Promise.resolve(onDelete?.()).finally(() => {
            setBusy(false);
            setConfirming(false);
          });
        }}
      />
    </Drawer>
  );
}
