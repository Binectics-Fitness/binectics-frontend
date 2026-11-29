"use client";

import { useState } from "react";
import {
  AVAILABLE_FIGURE_TONES,
  FIGURE_BODIES,
  SKIN_TONES,
  figureKey,
  figureName,
  type ExerciseFigure,
  type FigureBody,
} from "@/lib/exerciseFigure";
import { indexEntry, previewUrls } from "@/lib/exerciseFigures/resolve";
import type { FigureIndex } from "@/lib/exerciseFigures/types";

/**
 * Two figures and a row of skin tones (FIGURE-CHOICE-SPEC.md). Each figure
 * card is the live preview: it draws the body in the tone chosen below it, from
 * the index's neutral standing pose (six small files, nothing else is
 * downloaded here). Radios throughout; no text on the swatches (each has a
 * spoken name). A preview that fails to load leaves a plain tile: never
 * another figure. Selection is ink (a heavier border, a ring), not colour.
 */
export function ExerciseFigurePicker({
  value,
  onChange,
  baseUrl,
  index,
  tones = AVAILABLE_FIGURE_TONES,
}: {
  value: ExerciseFigure;
  onChange: (next: ExerciseFigure) => void;
  baseUrl: string;
  index: FigureIndex;
  tones?: readonly number[];
}) {
  return (
    <div>
      <div role="radiogroup" aria-label="Figure" className="grid max-w-[360px] grid-cols-2 gap-3">
        {FIGURE_BODIES.map((body) => (
          <FigureCard
            key={body}
            body={body}
            tone={value.tone}
            baseUrl={baseUrl}
            index={index}
            selected={value.body === body}
            onSelect={() => onChange({ ...value, body })}
          />
        ))}
      </div>
      <div role="radiogroup" aria-label="Skin tone" className="mt-4 flex gap-3">
        {tones.map((tone) => {
          const on = value.tone === tone;
          const meta = SKIN_TONES[tone];
          // The index carries the spoken tone name; the constant is the fallback.
          const name = indexEntry(index, figureKey({ body: value.body, tone }))?.tone_label ?? meta.name;
          return (
            <button
              key={tone}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${name} skin tone`}
              onClick={() => onChange({ ...value, tone })}
              className="flex h-11 w-11 items-center justify-center rounded-full"
              style={{ border: on ? "2px solid var(--ink)" : "2px solid transparent", background: "transparent", cursor: "pointer" }}
            >
              <span className="rounded-full" style={{ width: 34, height: 34, background: meta.swatch, border: "1px solid var(--border)" }} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FigureCard({
  body,
  tone,
  baseUrl,
  index,
  selected,
  onSelect,
}: {
  body: FigureBody;
  tone: number;
  baseUrl: string;
  index: FigureIndex;
  selected: boolean;
  onSelect: () => void;
}) {
  const key = figureKey({ body, tone });
  const { small, large } = previewUrls(baseUrl, index, key);
  // The file that failed, so a new body or tone starts clean.
  const [failed, setFailed] = useState<string | null>(null);
  const src = small ?? large;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={figureName(body)}
      onClick={onSelect}
      className="relative overflow-hidden rounded-(--r-3)"
      style={{
        aspectRatio: "4 / 5",
        background: "var(--bg)",
        border: selected ? "1.5px solid var(--ink)" : "1px solid var(--border)",
        cursor: "pointer",
        padding: 0,
      }}
    >
      {src && failed !== src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={small ?? undefined}
          srcSet={small && large ? `${small} 192w, ${large} 600w` : undefined}
          sizes="180px"
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setFailed(src)}
        />
      ) : null}
    </button>
  );
}
