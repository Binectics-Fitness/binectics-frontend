import type { ReactNode } from "react";
import styles from "./fasting.module.css";

/**
 * Pieces shared by the three fasting charts (7 day, 30 day, 12 week), so they
 * read as one chart: labelled hairline gridlines and date ticks. Every line is
 * labelled in text and hidden from screen readers (the group label states the
 * scale instead), so the line colour is decoration, never the only carrier.
 */
export interface GridLine {
  /** Percent of the plot height. */
  at: number;
  /** The text label, e.g. "12". Omit for an unlabelled reference line. */
  label?: string;
  kind?: "base" | "plan";
}

export function Gridlines({ lines }: { lines: GridLine[] }) {
  return (
    <div aria-hidden="true" data-testid="chart-gridlines">
      {lines.map((l, i) => (
        <i
          key={`${l.kind ?? "line"}-${l.at}-${i}`}
          className={`${styles.gl} ${l.kind === "base" ? styles.glBase : ""} ${l.kind === "plan" ? styles.glPlan : ""}`}
          style={{ bottom: `${l.at}%` }}
          data-kind={l.kind ?? "scale"}
        >
          {l.label !== undefined && <b>{l.label}</b>}
        </i>
      ))}
    </div>
  );
}

/** Date ticks under a strip: `count` equal columns, a tick centred under column `index`. */
export function Ticks({ ticks, count }: { ticks: { index: number; label: string }[]; count: number }): ReactNode {
  return (
    <div className={styles.ticks} aria-hidden="true" data-testid="chart-ticks">
      {ticks.map((t) => (
        <span key={t.index} style={{ left: `${((t.index + 0.5) / count) * 100}%` }}>
          {t.label}
        </span>
      ))}
    </div>
  );
}
