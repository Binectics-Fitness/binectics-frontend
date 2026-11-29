/**
 * The exercise figure a member chooses (body and skin tone). Same contract as
 * the mobile app and the API (User.exercise_figure). Spec:
 * binectics-plans/exercise-illustrations/INTEGRATION-SPEC.md (sections 1 and 9)
 * and FIGURE-CHOICE-SPEC.md. A private display preference: nobody else sees it.
 *
 * Six figures, key `<body>-t<tone>`: a-t1 a-t3 a-t5 b-t1 b-t3 b-t5. The default
 * is a-t5 and it is a rendered figure like the others (not the built-in art).
 */
export type FigureBody = "a" | "b";

export interface ExerciseFigure {
  body: FigureBody;
  /** 1 (Fair), 3 (Medium) or 5 (Deep). Tones 2 and 4 have no art. */
  tone: number;
}

export const FIGURE_BODIES: readonly FigureBody[] = ["a", "b"];

/** The tones that have rendered art, in picker order. Tones 2 and 4 are refused by the API. */
export const AVAILABLE_FIGURE_TONES: readonly number[] = [1, 3, 5];

/** The figure shown when the member has chosen none. */
export const DEFAULT_FIGURE: ExerciseFigure = { body: "a", tone: 5 };

/** Runtime kill switch (default on) and the picker's own flag. */
export const RENDERED_FIGURES_FLAG = "rendered_figures";
export const FIGURE_CHOICE_FLAG = "exercise_figure_choice";

/**
 * Swatch colours: the colour of the thing being chosen, not interface colour.
 * Approximate mid-skin values read from the figure renders (to be re-sampled
 * from the production skin maps). Spoken names are the figure review's labels.
 */
export const SKIN_TONES: Record<number, { name: string; swatch: string }> = {
  1: { name: "Fair", swatch: "#F0D2BC" },
  2: { name: "Light", swatch: "#E3B592" },
  3: { name: "Medium", swatch: "#C58F6A" },
  4: { name: "Brown", swatch: "#8E5B3E" },
  5: { name: "Deep", swatch: "#5B3A2B" },
};

export function figureKey(figure: ExerciseFigure): string {
  return `${figure.body}-t${figure.tone}`;
}

export function figureName(body: FigureBody): string {
  return `Figure ${body.toUpperCase()}`;
}

/** A stored tone 2 or 4 (none exist) maps to the nearest rendered tone; the lower one wins a tie. */
export function nearestAvailableTone(tone: number): number {
  let best = AVAILABLE_FIGURE_TONES[0];
  for (const t of AVAILABLE_FIGURE_TONES) {
    if (Math.abs(t - tone) < Math.abs(best - tone)) best = t;
  }
  return best;
}

/** What the API sent, or null when it is absent or not a figure this build knows. */
export function parseFigure(value: unknown): ExerciseFigure | null {
  if (!value || typeof value !== "object") return null;
  const { body, tone } = value as { body?: unknown; tone?: unknown };
  if (body !== "a" && body !== "b") return null;
  if (typeof tone !== "number" || !Number.isInteger(tone) || tone < 1 || tone > 5) return null;
  return { body, tone: nearestAvailableTone(tone) };
}

/** The saved figure, or the default when none was chosen. */
export function figureOrDefault(value: unknown): ExerciseFigure {
  return parseFigure(value) ?? DEFAULT_FIGURE;
}

export function sameFigure(a: ExerciseFigure, b: ExerciseFigure): boolean {
  return a.body === b.body && a.tone === b.tone;
}
