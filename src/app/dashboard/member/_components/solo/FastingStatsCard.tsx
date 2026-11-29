"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DSCard, IconTile } from "@/components/ds";
import { useOnline } from "@/hooks/useOnline";
import { useFastStats } from "@/lib/queries/fasting";
import {
  FAST_STATS_COPY,
  FAST_STATS_WEEKS,
  STATE_COPY,
  fastWeekNote,
  hoursMinutes,
  loadedAtNote,
  statHours,
  weekOfLabel,
} from "@/lib/solo/glanceCopy";
import { barPercent, defaultFastDay, niceCeil, shortHours, weekTicks } from "@/lib/solo/glance";
import { SOLO_HREFS } from "@/lib/solo/nav";
import { LOG_CATEGORY, LOG_ICON } from "@/lib/ui/categories";
import { categoryTone } from "@/lib/ui/tones";
import { deviceTimeZone } from "@/lib/solo/time";
import { Gridlines, Ticks } from "./FastingChartParts";
import { CardSkeleton } from "./parts";
import styles from "./fasting.module.css";

/**
 * Overall fasting numbers (api #405): fasts completed, total hours, average and
 * longest fast, and a 12 week strip. Real figures only: no fasts means an
 * empty state, never zeros; no streaks, goals or badges. The weekly hours are
 * rounded per week, so no weekly sum is printed beside the all-time total.
 */
export function FastingStatsCard() {
  const online = useOnline();
  const tz = deviceTimeZone();
  const stats = useFastStats(tz, FAST_STATS_WEEKS);
  const [picked, setPicked] = useState<string | null>(null);

  const weeks = useMemo(() => [...(stats.data?.weeks ?? [])].sort((a, b) => a.week_start.localeCompare(b.week_start)), [stats.data]);
  // The scale tops out at the smallest round figure that holds the tallest week.
  const max = useMemo(() => niceCeil(Math.max(1, ...weeks.map((w) => w.hours))), [weeks]);
  const selected =
    weeks.find((w) => w.week_start === picked) ??
    defaultFastDay(weeks.map((w) => ({ ...w, hours: w.sessions === 0 ? null : w.hours })));
  const all = stats.data?.all_time;
  const empty = !!all && all.sessions === 0;
  const stale = stats.isError && !!stats.data;

  return (
    <DSCard className="p-5.5">
      <div className="flex items-center gap-2.5">
        <IconTile icon={LOG_ICON.fast} tone={categoryTone(LOG_CATEGORY.fast)} size="sm" />
        <h2 className="font-mono text-[11px] uppercase tracking-[0.06em]" style={{ color: "var(--fg-3)" }}>
          {FAST_STATS_COPY.eyebrow}
        </h2>
      </div>

      {stats.isLoading ? (
        <div className="mt-4" role="status" aria-label="Loading your fasting numbers">
          <CardSkeleton height={220} />
        </div>
      ) : stats.isError && !stats.data ? (
        <div className="mt-4" data-testid="fast-stats-error">
          <p className="text-[15px] font-medium" style={{ color: "var(--ink)" }}>
            {online ? STATE_COPY.errorTitle : STATE_COPY.offlineNoSaved}
          </p>
          {online && (
            <p className="mt-1 text-[14px]" style={{ color: "var(--fg-3)" }}>
              {STATE_COPY.errorBody}
            </p>
          )}
          <button type="button" className="btn-ghost-v2 mt-3" style={{ height: 44 }} onClick={() => void stats.refetch()}>
            {STATE_COPY.retry}
          </button>
        </div>
      ) : empty ? (
        <div className="mt-4" data-testid="fast-stats-empty">
          <p className="text-[17px] font-medium" style={{ color: "var(--ink)" }}>
            {FAST_STATS_COPY.emptyTitle}
          </p>
          <p className="mt-1 text-[14px]" style={{ color: "var(--fg-2)" }}>
            {FAST_STATS_COPY.emptyBody}
          </p>
          <Link href={SOLO_HREFS.fasting} className="btn-ghost-v2 mt-3 inline-flex items-center" style={{ height: 44 }}>
            {FAST_STATS_COPY.startLink}
          </Link>
        </div>
      ) : all ? (
        <div className="mt-4">
          {(stale || !online) && (
            <p role="status" className="mb-3 rounded-(--r-2) p-3 text-[13px]" style={{ background: "var(--bg-3)", color: "var(--fg-2)" }}>
              {loadedAtNote(new Date(stats.dataUpdatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), !online)}{" "}
              <button type="button" className="underline underline-offset-2" style={{ minHeight: 44 }} onClick={() => void stats.refetch()}>
                {STATE_COPY.retry}
              </button>
            </p>
          )}
          <dl className={styles.statGrid} data-testid="fast-stats-figures">
            {[
              { k: "completed", label: FAST_STATS_COPY.completed, value: String(all.completed), note: `of ${all.sessions} ${all.sessions === 1 ? "fast" : "fasts"}` },
              { k: "total", label: FAST_STATS_COPY.total, value: statHours(all.hours), note: null },
              { k: "average", label: FAST_STATS_COPY.average, value: hoursMinutes(all.average_hours), note: null },
              { k: "longest", label: FAST_STATS_COPY.longest, value: hoursMinutes(all.longest_hours), note: null },
            ].map((f) => (
              <div key={f.k} className={styles.statCell} data-testid={`fast-stat-${f.k}`}>
                <dt className="text-[13px]" style={{ color: "var(--fg-2)" }}>
                  {f.label}
                </dt>
                <dd className="mt-1 text-[14px] font-medium whitespace-nowrap min-[380px]:text-[16px] sm:text-[22px]" style={{ color: "var(--ink)", fontVariantNumeric: "tabular-nums" }}>
                  {f.value}
                </dd>
                {f.note && (
                  <dd className="text-[12.5px]" style={{ color: "var(--fg-2)" }}>
                    {f.note}
                  </dd>
                )}
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[13px]" style={{ color: "var(--fg-2)" }}>
            {FAST_STATS_COPY.completedNote}
          </p>

          <h3 className="text-[14.5px] font-medium" style={{ color: "var(--ink)", marginTop: 24 }}>
            {FAST_STATS_COPY.trendTitle}
          </h3>
          <p className={styles.tapHint}>{FAST_STATS_COPY.hint}</p>
          <div className={styles.chart}>
            <div className={`${styles.plot} ${styles.plotShort}`}>
              <Gridlines lines={[{ at: 50, label: String(max / 2) }, { at: 100, label: String(max) }, { at: 0, kind: "base" }]} />
              <div
                className={`${styles.cols} ${styles.colsWeeks}`}
                role="group"
                aria-label={`${FAST_STATS_COPY.trendLabel}. ${FAST_STATS_COPY.scaleLabel(max)}`}
                data-testid="fast-stats-weeks"
              >
                {weeks.map((w) => {
                  const sel = selected?.week_start === w.week_start;
                  return (
                    <button
                      key={w.week_start}
                      type="button"
                      className={`${styles.col} ${sel ? styles.colSel : ""}`}
                      aria-label={`${weekOfLabel(w.week_start)}, ${fastWeekNote(w.sessions, w.hours)}`}
                      aria-pressed={sel}
                      onClick={() => setPicked(w.week_start)}
                    >
                      {w.sessions === 0 ? (
                        <span className={styles.gap} aria-hidden="true" />
                      ) : (
                        <>
                          {sel && (
                            <span className={styles.val} style={{ bottom: `calc(${barPercent(w.hours, max)}% + 5px)` }} aria-hidden="true" data-testid="fast-stats-val">
                              {shortHours(w.hours)}
                            </span>
                          )}
                          <span className={styles.bar} style={{ height: `${barPercent(w.hours, max)}%` }} aria-hidden="true" />
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            <Ticks ticks={weekTicks(weeks.map((w) => w.week_start))} count={weeks.length} />
          </div>
          {selected && (
            <div className="mt-3 rounded-(--r-2) p-3" style={{ background: "var(--bg-2)" }} role="status" data-testid="fast-stats-week">
              <p className="text-[14.5px] font-medium" style={{ color: "var(--ink)" }}>
                {weekOfLabel(selected.week_start)}
              </p>
              <p className="text-[14px]" style={{ color: "var(--fg-2)" }}>
                {fastWeekNote(selected.sessions, selected.hours ?? 0)}
              </p>
            </div>
          )}
          <p className="mt-2 text-[13px]" style={{ color: "var(--fg-2)" }}>
            {FAST_STATS_COPY.trendNote}
          </p>
          <p className="mt-1">
            <Link href={SOLO_HREFS.fastingHistory} className="inline-flex items-center text-[14px] underline underline-offset-2" style={{ color: "var(--fg-2)", minHeight: 44 }}>
              {FAST_STATS_COPY.historyLink}
            </Link>
          </p>
        </div>
      ) : null}
    </DSCard>
  );
}
