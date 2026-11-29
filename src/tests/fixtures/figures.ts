import type { FigureIndex, FigureManifest, FigureSet, FigureSizes } from "@/lib/exerciseFigures/types";

export const BASE = "https://cdn.test/binectics";

function sizes(name: string): FigureSizes {
  const file = (size: string, theme: string) => ({ path: `${name}--${size}--${theme}.abc123def456.webp`, sha256: "f".repeat(64), bytes: 1000 });
  const out: FigureSizes = {};
  for (const size of ["1200", "600", "192", "thumb"] as const) out[size] = { light: file(size, "light"), dark: file(size, "dark") };
  return out;
}

const KEYS = ["a-t1", "a-t3", "a-t5", "b-t1", "b-t3", "b-t5"];
const TONE_LABEL: Record<string, string> = { "1": "Fair", "3": "Medium", "5": "Deep" };

export const INDEX: FigureIndex = {
  schema: "binectics-exercise-figures-index/1",
  release: "2026-11-29",
  path_prefix: "exercise-figures/v1",
  default_figure: "a-t5",
  aliases: { "wall-push-up": "incline-push-up--wall" },
  figures: KEYS.map((key) => ({
    key,
    body: key[0],
    tone: Number(key[3]),
    figure_label: `Figure ${key[0].toUpperCase()}`,
    tone_label: TONE_LABEL[key[3]],
    manifest: { path: `${key}/manifest.123456789abc.json`, sha256: "e".repeat(64), bytes: 10 },
    exercise_count: 3,
    preview: { exercise_id: "dumbbell-lateral-raise", stage: "start", files: sizes(`preview-${key}`) },
  })),
};

export function manifestFor(key: string): FigureManifest {
  const stage = (ex: string, st: string) => sizes(`${ex}--${st}`);
  return {
    schema: "binectics-exercise-figure-manifest/1",
    figure: key,
    exercises: {
      squat: { kind: "loop", order: ["start", "end"], stages: { start: stage("squat", "start"), end: stage("squat", "end") } },
      burpee: { kind: "loop", order: ["start", "mid", "end"], stages: { start: stage("burpee", "start"), mid: stage("burpee", "mid"), end: stage("burpee", "end") } },
      plank: { kind: "still", order: ["hold"], stages: { hold: stage("plank", "hold") } },
    },
  };
}

export function setFor(key = "a-t5"): FigureSet {
  return { figureKey: key, baseUrl: BASE, index: INDEX, manifest: manifestFor(key) };
}
