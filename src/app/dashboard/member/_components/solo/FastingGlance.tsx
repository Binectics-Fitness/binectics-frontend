"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChipGroup, DSCard } from "@/components/ds";
import { useOnline } from "@/hooks/useOnline";
import type { FastingWindow } from "@/lib/api/memberTargets";
import { useSeries } from "@/lib/queries/glance";
import {
  FASTING_GLANCE_COPY,
  STATE_COPY,
  type FastingSpan,
  fastingAverageEyebrow,
  fastingAverageSentence,
  fastingDayLabel,
  fastingDayNote,
  hoursMinutes,
  loadedAtNote,
  planLegend,
} from "@/lib/solo/glanceCopy";
import { barPercent, dayKeyOf, dayTicks, defaultFastDay, fastAverage, fastDays, shortHours, windowOf, type FastDay } from "@/lib/solo/glance";
import { SOLO_HREFS } from "@/lib/solo/nav";
import { deviceTimeZone } from "@/lib/solo/time";
import { Gridlines, Ticks, type GridLine } from "./FastingChartParts";
import { CardSkeleton, Switch } from "./parts";
import styles from "./fasting.module.css";

/** The scale every bar shares: the 24 hour cap. */
const SCALE_HOURS = 24;

/**
 * Fasting, labelled bars: one column per day (hours from fasts that ENDED that
 * day), on a shared 0 to 24 h scale with labelled 12 h and 24 h lines. A day
 * with no fast is a GAP (a short dash, never a zero, never "missed"). The
 * dashed line is the member's own plan, a reference and never a target, shown
 * only if they set one and switch it on. The chart opens on the latest day with
 * a fast. Seven days are seven real buttons; thirty days are a strip with a
 * real range slider.
 */
export function FastingGlance({ window: ownWindow }: { window: FastingWindow | null }) {
  const online = useOnline();
  const tz = deviceTimeZone();
  const today = dayKeyOf(new Date());
  const win = windowOf(today, 30);
  const [span, setSpan] = useState<FastingSpan>(7);
  const [showBand, setShowBand] = useState(true);
  const [picked, setPicked] = useState<string | null>(null);

  const series = useSeries({ metric: "fasting_hours", from: win.from, to: win.to, tz, bucket: "day", enabled: true });
  const cells = useMemo(() => fastDays(series.data?.points ?? [], today, span), [series.data, today, span]);
  const { average, days } = fastAverage(cells);
  const band = ownWindow && showBand ? { min: ownWindow.min_hours, max: ownWindow.max_hours } : null;

  const selected: FastDay = cells.find((c) => c.day === picked) ?? defaultFastDay(cells);
  const lines: GridLine[] = [
    { at: 50, label: "12" },
    { at: 100, label: "24" },
    ...(band ? [band.min, ...(band.max !== band.min ? [band.max] : [])].map((h): GridLine => ({ at: barPercent(h, SCALE_HOURS), kind: "plan" })) : []),
    { at: 0, kind: "base" },
  ];
  const stale = series.isError && !!series.data;
  const empty = !!series.data && series.data.points.length === 0;

  return (
    <DSCard className="p-5.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.06em]" style={{ color: "var(--fg-3)" }}>
          Fasting · last {span} days
        </h2>
        <ChipGroup
          label="Fasting period"
          options={([7, 30] as FastingSpan[]).map((n) => ({
            value: String(n),
            label: n === 7 ? FASTING_GLANCE_COPY.chip7 : FASTING_GLANCE_COPY.chip30,
          }))}
          value={String(span)}
          onChange={(v) => {
            setSpan(Number(v) as FastingSpan);
            setPicked(null);
          }}
        />
      </div>

      {series.isLoading ? (
        <div className="mt-4" role="status" aria-label="Loading your fasts">
          <CardSkeleton height={180} />
        </div>
      ) : series.isError && !series.data ? (
        <div className="mt-4">
          <p className="text-[15px] font-medium" style={{ color: "var(--ink)" }}>
            {online ? STATE_COPY.errorTitle : STATE_COPY.offlineNoSaved}
          </p>
          {online && (
            <p className="mt-1 text-[14px]" style={{ color: "var(--fg-3)" }}>
              {STATE_COPY.errorBody}
            </p>
          )}
          <button type="button" className="btn-ghost-v2 mt-3" style={{ height: 44 }} onClick={() => void series.refetch()}>
            {STATE_COPY.retry}
          </button>
        </div>
      ) : empty ? (
        <div className="mt-4" data-testid="fasting-empty">
          <p className="text-[17px] font-medium" style={{ color: "var(--ink)" }}>
            {FASTING_GLANCE_COPY.emptyTitle}
          </p>
          <p className="mt-1 text-[14px]" style={{ color: "var(--fg-3)" }}>
            {FASTING_GLANCE_COPY.emptyBody}
          </p>
        </div>
      ) : (
        <div className="mt-4">
          {(stale || !online) && (
            <p role="status" className="mb-3 rounded-(--r-2) p-3 text-[13px]" style={{ background: "var(--bg-3)", color: "var(--fg-2)" }}>
              {loadedAtNote(new Date(series.dataUpdatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), !online)}{" "}
              <button type="button" className="underline underline-offset-2" style={{ minHeight: 44 }} onClick={() => void series.refetch()}>
                {STATE_COPY.retry}
              </button>
            </p>
          )}
          <p className="font-mono text-[11px] uppercase tracking-[0.06em]" style={{ color: "var(--fg-3)" }}>
            {fastingAverageEyebrow(span)}
          </p>
          <p className="mt-1 text-[22px] font-medium" style={{ color: "var(--ink)" }} data-testid="fasting-average">
            {average === null ? FASTING_GLANCE_COPY.noFast : fastingAverageSentence(average, days)}
          </p>

          {span === 7 && (
            <p className={styles.tapHint}>{FASTING_GLANCE_COPY.hint7}</p>
          )}
          <div className={`${styles.chart} ${span === 7 ? styles.chartBleed : ""}`}>
            <div className={styles.plot}>
              <Gridlines lines={lines} />
              <div
                className={`${styles.cols} ${span === 30 ? `${styles.colsGap} ${styles.cols30}` : ""}`}
                role="group"
                aria-label={`${span === 7 ? FASTING_GLANCE_COPY.group7Label : FASTING_GLANCE_COPY.strip30Label}. ${FASTING_GLANCE_COPY.scaleDay}`}
                data-testid="fasting-strip"
              >
                {cells.map((c) => {
                  const sel = c.day === selected.day;
                  const inner = (
                    <>
                      {c.hours === null && c.isToday && <span className={styles.slotToday} aria-hidden="true" data-testid="fasting-today-slot" />}
                      {c.hours === null ? (
                        <span className={styles.gap} aria-hidden="true" />
                      ) : (
                        <>
                          {span === 7 && (
                            <span className={styles.val} style={{ bottom: `calc(${barPercent(c.hours, SCALE_HOURS)}% + 5px)` }} aria-hidden="true" data-testid="fasting-val">
                              {shortHours(c.hours)}
                            </span>
                          )}
                          <span className={styles.bar} style={{ height: `${barPercent(c.hours, SCALE_HOURS)}%` }} aria-hidden="true" />
                        </>
                      )}
                    </>
                  );
                  return span === 7 ? (
                    <button
                      key={c.day}
                      type="button"
                      className={`${styles.col} ${sel ? styles.colSel : ""}`}
                      aria-label={fastingDayLabel(c.longLabel, c.hours, c.isToday)}
                      aria-pressed={sel}
                      onClick={() => setPicked(c.day)}
                    >
                      {inner}
                    </button>
                  ) : (
                    <span key={c.day} className={`${styles.col} ${sel ? styles.colSel : ""}`}>
                      {inner}
                    </span>
                  );
                })}
              </div>
            </div>
            {span === 7 ? (
              <div className={styles.labs} aria-hidden="true" data-testid="fasting-labels">
                {cells.map((c) => (
                  <span key={c.day} className={c.isToday ? styles.labToday : ""}>
                    <b>
                      <span className={styles.dayFull}>{c.name}</span>
                      <span className={styles.dayInit}>{c.initial}</span>
                    </b>
                    <span className={styles.dayDate}>{c.dateNum}</span>
                  </span>
                ))}
              </div>
            ) : (
              <Ticks ticks={dayTicks(cells)} count={cells.length} />
            )}
          </div>
          <div className={styles.legend}>
            {band && (
              <span data-testid="fasting-plan-legend">
                <i aria-hidden="true" />
                {planLegend(band.min, band.max)}
              </span>
            )}
            <span aria-hidden="true">Scale: hours, 0 to 24</span>
          </div>
          {span === 30 && (
            <div className="mt-2">
              <label htmlFor="inspect-day" className="mt-3 block text-[13px]" style={{ color: "var(--fg-2)" }}>
                {FASTING_GLANCE_COPY.inspect}
              </label>
              <input
                id="inspect-day"
                type="range"
                className={styles.slider}
                min={0}
                max={cells.length - 1}
                step={1}
                value={Math.max(0, cells.findIndex((c) => c.day === selected.day))}
                onChange={(e) => setPicked(cells[Number(e.target.value)]?.day ?? null)}
                aria-valuetext={fastingDayLabel(selected.longLabel, selected.hours, selected.isToday)}
              />
            </div>
          )}

          <div className="mt-3 rounded-(--r-2) p-3" style={{ background: "var(--bg-2)" }} data-testid="fasting-day" role="status">
            <p className="text-[14.5px] font-medium" style={{ color: "var(--ink)" }}>
              {selected.longLabel}
            </p>
            <p className="text-[14px]" style={{ color: "var(--fg-2)" }}>
              {selected.hours === null ? (selected.isToday ? FASTING_GLANCE_COPY.noFastYet : FASTING_GLANCE_COPY.noFast) : hoursMinutes(selected.hours)}
            </p>
            <p className="text-[13px]" style={{ color: "var(--fg-2)" }}>
              {selected.isToday && selected.hours === null
                ? FASTING_GLANCE_COPY.countedLine
                : fastingDayNote({ hours: selected.hours, count: selected.count, band })}
            </p>
          </div>

          <p className="mt-2 text-[13px]" style={{ color: "var(--fg-2)" }}>
            {FASTING_GLANCE_COPY.gapLine}
          </p>
          {ownWindow && (
            <>
              <div className="mt-2 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[14px]" style={{ color: "var(--ink)" }}>
                    {FASTING_GLANCE_COPY.windowSwitch}
                  </p>
                  <p className="text-[12.5px]" style={{ color: "var(--fg-2)" }}>
                    {FASTING_GLANCE_COPY.windowSwitchNote}
                  </p>
                </div>
                <Switch on={showBand} label={FASTING_GLANCE_COPY.windowSwitch} onChange={setShowBand} />
              </div>
            </>
          )}
          <p className="mt-2">
            <Link href={SOLO_HREFS.fastingHistory} className="inline-flex items-center text-[14px] underline underline-offset-2" style={{ color: "var(--fg-2)", minHeight: 44 }}>
              {FASTING_GLANCE_COPY.listLink}
            </Link>
          </p>
        </div>
      )}
    </DSCard>
  );
}
