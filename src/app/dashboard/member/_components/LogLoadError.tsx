"use client";

/**
 * A log list that could not be read. Says so plainly and offers the retry; the
 * form above it stays usable, so nothing typed is lost. Same shape as the
 * records pages' LoadError.
 */
export function LogLoadError({ title, message, onRetry, busy }: { title: string; message: string; onRetry: () => void; busy?: boolean }) {
  return (
    <div
      role="alert"
      data-testid="log-load-error"
      className="mb-3.5 flex flex-col gap-2 rounded-(--r-3) border p-4"
      style={{ background: "var(--danger-soft)", borderColor: "var(--border)" }}
    >
      <p className="text-[14px] font-medium" style={{ color: "var(--danger-ink)" }}>
        {title}
      </p>
      <p className="text-[13px]" style={{ color: "var(--fg-2)" }}>
        {message}
      </p>
      <div>
        <button type="button" className="btn-ghost-v2" style={{ height: 44 }} onClick={onRetry} disabled={busy} aria-busy={busy}>
          {busy ? "Trying" : "Try again"}
        </button>
      </div>
    </div>
  );
}
