/** Shapes of the figure directory (INTEGRATION-SPEC.md section 3). */

export type FigureSize = "1200" | "600" | "192" | "thumb";
export type FigureTheme = "light" | "dark";

export interface FigureFile {
  /** Relative to the figure's own folder: `<base_url>/<path_prefix>/<figure>/`. */
  path: string;
  sha256: string;
  bytes: number;
}

export type FigureSizes = Partial<Record<FigureSize, Partial<Record<FigureTheme, FigureFile>>>>;

export interface FigureIndexEntry {
  key: string;
  body: string;
  tone: number;
  figure_label: string;
  tone_label: string;
  /** Relative to `<base_url>/<path_prefix>/`. */
  manifest: { path: string; sha256: string; bytes: number };
  exercise_count: number;
  preview: { exercise_id: string; stage: string; files: FigureSizes };
}

export interface FigureIndex {
  schema: string;
  release: string;
  path_prefix: string;
  default_figure: string;
  aliases: Record<string, string>;
  figures: FigureIndexEntry[];
}

/** GET /exercise-figures. `index` is null while the kill switch is off. */
export interface ExerciseFiguresResponse {
  enabled: boolean;
  base_url: string;
  index: FigureIndex | null;
}

export type FigureStage = "start" | "mid" | "end" | "hold" | "behind";

export interface ManifestExercise {
  kind: "loop" | "still";
  order: FigureStage[];
  stages: Partial<Record<FigureStage, FigureSizes>>;
}

export interface FigureManifest {
  schema: string;
  figure: string;
  exercises: Record<string, ManifestExercise>;
}

/** What the renderer needs for one exercise and one figure: absolute URLs, per stage, in playback order. */
export interface RenderedExercise {
  libraryId: string;
  kind: "loop" | "still";
  order: FigureStage[];
  /** `urls(stage, size)` gives the absolute file URL, or null when that size is missing. */
  urls: (stage: FigureStage, size: FigureSize) => string | null;
}

/** The loaded directory for the member's figure. */
export interface FigureSet {
  figureKey: string;
  baseUrl: string;
  index: FigureIndex;
  manifest: FigureManifest;
}
