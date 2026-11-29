import type {
  FigureFile,
  FigureIndex,
  FigureIndexEntry,
  FigureManifest,
  FigureSet,
  FigureSize,
  FigureStage,
  FigureTheme,
  RenderedExercise,
} from "./types";

/**
 * The web app has no dark mode, so only the light files are ever fetched
 * (INTEGRATION-SPEC.md section 2: pick the theme from the app's colour scheme).
 * When the app gains a theme, read it where this constant is used.
 */
export const FIGURE_THEME: FigureTheme = "light";

/** Absolute URL of a file under one figure's folder. Never hand-built elsewhere. */
export function figureFileUrl(baseUrl: string, index: Pick<FigureIndex, "path_prefix">, figure: string, file: Pick<FigureFile, "path">): string {
  return `${baseUrl.replace(/\/+$/, "")}/${index.path_prefix}/${figure}/${file.path}`;
}

/** Absolute URL of a figure's manifest (its path is relative to the prefix, not the figure folder). */
export function manifestUrl(baseUrl: string, index: Pick<FigureIndex, "path_prefix">, entry: Pick<FigureIndexEntry, "manifest">): string {
  return `${baseUrl.replace(/\/+$/, "")}/${index.path_prefix}/${entry.manifest.path}`;
}

export function indexEntry(index: FigureIndex, key: string): FigureIndexEntry | null {
  return index.figures.find((f) => f.key === key) ?? null;
}

/** The library id an app/media id stands for: `aliases[id] ?? id`. */
export function libraryIdFor(index: Pick<FigureIndex, "aliases">, id: string): string {
  return Object.prototype.hasOwnProperty.call(index.aliases, id) ? index.aliases[id] : id;
}

/** Whether this figure has rendered art for the id (after the alias). False is normal, not an error. */
export function hasRenderedArt(set: FigureSet | null | undefined, id: string | null | undefined): boolean {
  if (!set || !id) return false;
  const lib = libraryIdFor(set.index, id);
  return Object.prototype.hasOwnProperty.call(set.manifest.exercises, lib);
}

/** The exercise's stills for the loaded figure, or null when it has none (the built-in figure stays). */
export function renderedExercise(set: FigureSet | null | undefined, id: string | null | undefined): RenderedExercise | null {
  if (!set || !id || !hasRenderedArt(set, id)) return null;
  const libraryId = libraryIdFor(set.index, id);
  const ex = set.manifest.exercises[libraryId];
  if (!ex || !ex.order?.length) return null;
  return {
    libraryId,
    kind: ex.kind,
    order: ex.order,
    urls: (stage: FigureStage, size: FigureSize) => {
      const file = ex.stages[stage]?.[size]?.[FIGURE_THEME];
      return file ? figureFileUrl(set.baseUrl, set.index, set.figureKey, file) : null;
    },
  };
}

/** The picker's neutral standing pose for one figure, straight from the index (no manifest fetch). */
export function previewUrls(baseUrl: string, index: FigureIndex, key: string): { small: string | null; large: string | null } {
  const entry = indexEntry(index, key);
  if (!entry) return { small: null, large: null };
  const pick = (size: FigureSize) => {
    const file = entry.preview.files[size]?.[FIGURE_THEME];
    return file ? figureFileUrl(baseUrl, index, key, file) : null;
  };
  return { small: pick("192"), large: pick("600") };
}

export function parseManifestJson(text: string): FigureManifest | null {
  try {
    const m = JSON.parse(text) as FigureManifest;
    if (!m || typeof m !== "object" || !m.exercises || typeof m.exercises !== "object") return null;
    return m;
  } catch {
    return null;
  }
}
