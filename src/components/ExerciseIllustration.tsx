"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useExerciseArt } from "@/hooks/useExerciseArt";
import { hasBuiltinIllustration, humanizeExerciseId } from "@/lib/exercises/builtinArt";
import { EXERCISE_ILLUSTRATION_LABELS } from "@/lib/exercises/illustrations";
import { STEP_MS, STAGE_FADE_MS, pingPongSequence } from "@/lib/exerciseFigures/playback";
import type { FigureSize } from "@/lib/exerciseFigures/types";

/**
 * Whether a built-in (bundled SVG) illustration exists. Kept here so the many
 * callers that gate on it keep one import; whether ANY art exists (rendered
 * figures included) is `useExerciseArt().has`.
 */
export const hasExerciseIllustration = hasBuiltinIllustration;

/**
 * Where a still is shown, which decides the file that is downloaded
 * (INTEGRATION-SPEC.md section 2):
 *   thumb  list rows up to about 56 px: the thumbnail, first still only
 *   card   tiles up to about 96 px: the 192 px file
 *   detail exercise page, guided session, library panel: 600 px, 1200 px on 2x screens
 */
export type ArtSize = "thumb" | "card" | "detail";

/** Files that failed in this page session are not asked for again (no retry storms). */
const FAILED = new Set<string>();

function subscribeReducedMotion(cb: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener?.("change", cb);
  return () => mq.removeEventListener?.("change", cb);
}
const reducedMotionNow = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Index of the stage to show: steps through the ping-pong order while `running`, resting on the first stage otherwise. */
function useStageIndex(count: number, running: boolean): number {
  const seq = useMemo(() => pingPongSequence(count), [count]);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!running || seq.length < 2) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % seq.length), STEP_MS);
    return () => clearTimeout(t);
  }, [running, seq, step]);
  return seq[step % seq.length] ?? 0;
}

/** True while the element is on screen and the tab is visible. Timers do not run for art nobody can see. */
function useOnScreen(ref: React.RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => setInView(entries.some((e) => e.isIntersecting)));
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  useEffect(() => {
    const on = () => setTabVisible(document.visibilityState !== "hidden");
    on();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return inView && tabVisible;
}

/**
 * The stills are flattened onto paper and the floor shadow runs to the left, right and bottom
 * edge, which shows as a faint floor rectangle on the page. Fading those edges to transparent
 * lets the shadow dissolve into the tile behind it (light theme only; no art is changed).
 */
const EDGE_FADE = {
  maskImage: "linear-gradient(to right, transparent, #000 7%, #000 93%, transparent), linear-gradient(to bottom, #000 90%, transparent)",
  maskComposite: "intersect",
  WebkitMaskImage: "linear-gradient(to right, transparent, #000 7%, #000 93%, transparent), linear-gradient(to bottom, #000 90%, transparent)",
  WebkitMaskComposite: "source-in",
} as const;

const fill = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" } as const;

/**
 * Exercise art. The member's chosen rendered figure when there is one (two
 * stills crossfading, one still for hold-only exercises, the first still under
 * reduced motion), the bundled SVG otherwise: while the stills load, offline,
 * on a failed download, with the kill switch off, and for exercises with no
 * rendered art. Illustrated demo art, not professionally reviewed.
 *
 * The box never changes size when the stills arrive: it is 4:3 (the stills'
 * shape) unless `fitParent` is set, and both kinds of art are contained in it.
 * Returns null for an id with no art of either kind so callers can show their
 * own fallback (gate on `useExerciseArt().has`).
 */
export default function ExerciseIllustration({
  mediaId,
  name,
  size = "detail",
  fitParent = false,
  className,
}: {
  mediaId?: string | null;
  /** Alt text: the exercise name. Defaults to the id, spelled out. */
  name?: string;
  size?: ArtSize;
  /** Fill a parent that already has its own shape (a square tile), instead of a 4:3 box. */
  fitParent?: boolean;
  className?: string;
}) {
  const art = useExerciseArt();
  const rendered = art.rendered(mediaId);
  const builtin = hasBuiltinIllustration(mediaId);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useSyncExternalStore(subscribeReducedMotion, reducedMotionNow, () => false);
  const onScreen = useOnScreen(rootRef);

  const file: FigureSize = size === "thumb" ? "thumb" : size === "card" ? "192" : "600";
  const urls = useMemo(() => {
    if (!rendered) return null;
    const stages = size === "thumb" || reduced || rendered.kind === "still" ? rendered.order.slice(0, 1) : rendered.order;
    const out = stages.map((stage) => ({
      stage,
      src: rendered.urls(stage, file),
      big: size === "detail" ? rendered.urls(stage, "1200") : null,
    }));
    return out.every((u) => !!u.src) ? (out as { stage: string; src: string; big: string | null }[]) : null;
  }, [rendered, size, reduced, file]);

  const [loaded, setLoaded] = useState<Record<string, true>>({});
  const [, setFailedTick] = useState(0);
  const dead = !!urls && urls.some((u) => FAILED.has(u.src));
  const usable = urls && !dead;
  const allLoaded = !!usable && urls.every((u) => loaded[u.src]);
  const firstLoaded = !!usable && !!loaded[urls[0].src];
  const shown = useStageIndex(usable ? urls.length : 1, !!usable && allLoaded && onScreen && !reduced && urls.length > 1);

  if (!mediaId || (!builtin && !rendered)) return null;
  const label = name ?? humanizeExerciseId(mediaId);
  const mode = usable ? "rendered" : builtin ? "builtin" : "none";
  const sizes = "320px";

  return (
    <div
      ref={rootRef}
      role={usable ? "img" : undefined}
      aria-label={usable ? label : undefined}
      data-art={mode}
      data-stage={usable ? urls[shown]?.stage : undefined}
      className={`relative overflow-hidden ${className ?? ""}`}
      // The stills are flattened onto paper (the app's --bg): the box takes the same colour, so a still
      // in a taller tile (a square thumbnail) letterboxes invisibly instead of as bands.
      style={{
        ...(fitParent ? { width: "100%", height: "100%" } : { aspectRatio: "4 / 3", width: "100%" }),
        ...(rendered ? { background: "var(--bg)" } : null),
      }}
    >
      {builtin && (
        <picture>
          <source media="(prefers-reduced-motion: reduce)" srcSet={`/exercises/${mediaId}-end.svg`} />
          <img
            src={`/exercises/${mediaId}${size === "thumb" ? "-end" : ""}.svg`}
            alt={usable || size === "thumb" ? "" : (EXERCISE_ILLUSTRATION_LABELS[mediaId] ?? label)}
            loading="lazy"
            decoding="async"
            style={{ ...fill, opacity: firstLoaded ? 0 : 1, transition: reduced ? undefined : `opacity ${STAGE_FADE_MS / 3}ms ease-out` }}
          />
        </picture>
      )}
      {usable &&
        urls.map((u, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={u.src}
            src={u.src}
            srcSet={u.big ? `${u.src} 600w, ${u.big} 1200w` : undefined}
            sizes={u.big ? sizes : undefined}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onLoad={() => setLoaded((l) => (l[u.src] ? l : { ...l, [u.src]: true }))}
            onError={() => {
              FAILED.add(u.src);
              setFailedTick((n) => n + 1);
            }}
            style={{
              ...fill,
              ...EDGE_FADE,
              // The incoming still fades in ON TOP of the outgoing one, which stays fully opaque until the
              // fade has finished (then drops at once): no dip in brightness, a plain dissolve.
              zIndex: i === shown ? 2 : 1,
              opacity: i === shown && loaded[u.src] ? 1 : 0,
              transition: reduced
                ? undefined
                : i === shown
                  ? `opacity ${STAGE_FADE_MS}ms ease-in-out`
                  : `opacity 0s linear ${STAGE_FADE_MS}ms`,
            }}
          />
        ))}
    </div>
  );
}
