import { afterEach, describe, expect, it, vi } from "vitest";
import { BASE, INDEX, manifestFor, setFor } from "@/tests/fixtures/figures";
import { STEP_MS, pingPongSequence } from "../playback";
import { FIGURE_THEME, figureFileUrl, hasRenderedArt, libraryIdFor, manifestUrl, previewUrls, renderedExercise } from "../resolve";
import { loadManifest } from "../client";
import { DEFAULT_FIGURE, figureKey, figureOrDefault, nearestAvailableTone, parseFigure, sameFigure } from "@/lib/exerciseFigure";

describe("figure ids and choice", () => {
  it("builds the key from body and tone and defaults to a-t5", () => {
    expect(figureKey({ body: "b", tone: 3 })).toBe("b-t3");
    expect(figureKey(DEFAULT_FIGURE)).toBe("a-t5");
    expect(figureOrDefault(undefined)).toEqual(DEFAULT_FIGURE);
    expect(figureOrDefault(null)).toEqual(DEFAULT_FIGURE);
    expect(figureOrDefault({ body: "b", tone: 1 })).toEqual({ body: "b", tone: 1 });
  });

  it("maps a stored tone 2 or 4 to the nearest rendered tone, and refuses junk", () => {
    expect(nearestAvailableTone(2)).toBe(1);
    expect(nearestAvailableTone(4)).toBe(3);
    expect(parseFigure({ body: "a", tone: 4 })).toEqual({ body: "a", tone: 3 });
    expect(parseFigure({ body: "c", tone: 1 })).toBeNull();
    expect(parseFigure({ body: "a", tone: 9 })).toBeNull();
    expect(parseFigure("a-t1")).toBeNull();
    expect(sameFigure({ body: "a", tone: 5 }, DEFAULT_FIGURE)).toBe(true);
  });
});

describe("playback", () => {
  it("ping-pongs two and three stages", () => {
    expect(pingPongSequence(1)).toEqual([0]);
    expect(pingPongSequence(2)).toEqual([0, 1]);
    expect(pingPongSequence(3)).toEqual([0, 1, 2, 1]);
  });
  it("one full cycle of two stages is 2.6 s", () => {
    expect(2 * STEP_MS).toBe(2600);
  });
});

describe("resolving art from the manifest", () => {
  it("builds every URL from the manifest path, never by hand", () => {
    const set = setFor("b-t3");
    const ex = renderedExercise(set, "squat")!;
    expect(ex.order).toEqual(["start", "end"]);
    const url = ex.urls("start", "600")!;
    expect(url).toBe(`${BASE}/exercise-figures/v1/b-t3/squat--start--600--light.abc123def456.webp`);
    expect(url).toBe(figureFileUrl(BASE, INDEX, "b-t3", manifestFor("b-t3").exercises.squat.stages.start!["600"]!.light!));
    expect(FIGURE_THEME).toBe("light");
  });

  it("knows loop, mid and hold-only exercises", () => {
    const set = setFor();
    expect(renderedExercise(set, "burpee")!.order).toEqual(["start", "mid", "end"]);
    const plank = renderedExercise(set, "plank")!;
    expect(plank.kind).toBe("still");
    expect(plank.order).toEqual(["hold"]);
  });

  it("returns null for an exercise with no rendered art (the built-in figure stays), including the wall alias", () => {
    const set = setFor();
    expect(renderedExercise(set, "wall-push-up")).toBeNull();
    expect(libraryIdFor(INDEX, "wall-push-up")).toBe("incline-push-up--wall");
    expect(hasRenderedArt(set, "wall-push-up")).toBe(false);
    expect(hasRenderedArt(set, "nonsense")).toBe(false);
    expect(hasRenderedArt(null, "squat")).toBe(false);
    expect(renderedExercise(set, null)).toBeNull();
  });

  it("returns null when a size is missing instead of a broken URL", () => {
    const set = setFor();
    delete set.manifest.exercises.squat.stages.start!["600"];
    expect(renderedExercise(set, "squat")!.urls("start", "600")).toBeNull();
  });

  it("finds the picker previews in the index and the manifest path under the prefix", () => {
    const p = previewUrls(BASE, INDEX, "b-t1");
    expect(p.small).toBe(`${BASE}/exercise-figures/v1/b-t1/preview-b-t1--192--light.abc123def456.webp`);
    expect(p.large).toContain("--600--light");
    expect(previewUrls(BASE, INDEX, "z-t9")).toEqual({ small: null, large: null });
    expect(manifestUrl(`${BASE}/`, INDEX, INDEX.figures[0])).toBe(`${BASE}/exercise-figures/v1/a-t1/manifest.123456789abc.json`);
  });
});

describe("loadManifest", () => {
  const directory = { enabled: true, base_url: BASE, index: INDEX };
  const body = JSON.stringify(manifestFor("a-t5"));
  afterEach(() => vi.restoreAllMocks());

  async function sha(text: string) {
    const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  const ok = (text: string) => vi.fn(async () => new Response(text, { status: 200 })) as unknown as typeof fetch;

  it("accepts a manifest whose sha256 matches the index", async () => {
    const dir = structuredClone(directory);
    dir.index.figures.find((f) => f.key === "a-t5")!.manifest.sha256 = await sha(body);
    const m = await loadManifest(dir, "a-t5", ok(body));
    expect(Object.keys(m.exercises)).toContain("squat");
  });

  it("discards a manifest whose sha256 differs (the caller falls back to the built-in figures)", async () => {
    await expect(loadManifest(structuredClone(directory), "a-t5", ok(body))).rejects.toThrow(/sha256/);
  });

  it("fails on a bad status, unreadable JSON and an unknown figure", async () => {
    const dir = structuredClone(directory);
    dir.index.figures.find((f) => f.key === "a-t5")!.manifest.sha256 = await sha("nope");
    await expect(loadManifest(dir, "a-t5", vi.fn(async () => new Response("", { status: 503 })) as unknown as typeof fetch)).rejects.toThrow(/503/);
    await expect(loadManifest(dir, "a-t5", ok("nope"))).rejects.toThrow(/not readable/);
    await expect(loadManifest(dir, "q-t1", ok(body))).rejects.toThrow(/No figure/);
  });
});

describe("call sites decide 'Illustrated' from rendered art as well as the built-in set", async () => {
  const { resolveClientArt } = await import("@/lib/exercises/clientArt");
  const { artTag } = await import("@/components/exercises/ExerciseLibraryView");
  const set = setFor();
  const has = (id: string) => hasRenderedArt(set, id) || id === "chair-squat";

  it("a library exercise with only rendered art is Illustrated; without any it is Text only", () => {
    expect(artTag({ id: "burpee" })).toBe("Text only"); // built-in set only: no art
    expect(artTag({ id: "burpee" }, has)).toBe("Illustrated");
    expect(artTag({ id: "wall-push-up" }, has)).toBe("Text only");
  });

  it("a client's exercise resolves to rendered art, falling back from a variant to its exercise", () => {
    expect(resolveClientArt({ libraryExerciseId: "burpee" })).toBeNull();
    expect(resolveClientArt({ libraryExerciseId: "burpee" }, has)).toBe("burpee");
    expect(resolveClientArt({ libraryExerciseId: "squat", libraryVariant: "tempo" }, has)).toBe("squat");
    expect(resolveClientArt({ mediaId: "chair-squat" }, has)).toBe("chair-squat");
    expect(resolveClientArt({ libraryExerciseId: "nonsense" }, has)).toBeNull();
  });
});
