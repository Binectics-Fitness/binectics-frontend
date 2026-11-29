import { exerciseFiguresService } from "@/lib/api/exerciseFigures";
import { indexEntry, manifestUrl, parseManifestJson } from "./resolve";
import type { ExerciseFiguresResponse, FigureManifest, FigureSet } from "./types";

export const figureKeys = {
  all: ["exerciseFigures"] as const,
  directory: (userId: string | null | undefined) => [...figureKeys.all, "directory", userId ?? "anon"] as const,
  manifest: (figure: string, sha256: string) => [...figureKeys.all, "manifest", figure, sha256] as const,
};

/** GET /exercise-figures. Throws when the call fails, so a query keeps its last good copy. */
export async function loadDirectory(): Promise<ExerciseFiguresResponse> {
  const res = await exerciseFiguresService.get();
  if (!res.success || !res.data) throw new Error(res.message || "Couldn't load the exercise figures");
  return res.data;
}

async function sha256Hex(bytes: ArrayBuffer): Promise<string | null> {
  const subtle = typeof globalThis.crypto !== "undefined" ? globalThis.crypto.subtle : undefined;
  if (!subtle) return null;
  const digest = await subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * One figure's manifest. The index pins its sha256: a download that differs is
 * discarded (this throws, so the caller falls back to the built-in figures).
 * The hash can only be computed in a secure context; without one (plain http
 * off localhost) the pin cannot be checked and the manifest is used as is.
 * The browser HTTP cache holds it: the file name carries a hash and the host
 * sends `immutable`.
 */
export async function loadManifest(
  directory: ExerciseFiguresResponse,
  key: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FigureManifest> {
  const index = directory.index;
  const entry = index ? indexEntry(index, key) : null;
  if (!index || !entry) throw new Error(`No figure ${key} in the index`);
  const res = await fetchImpl(manifestUrl(directory.base_url, index, entry));
  if (!res.ok) throw new Error(`Manifest ${key}: ${res.status}`);
  const bytes = await res.arrayBuffer();
  const got = await sha256Hex(bytes);
  if (got !== null && got !== entry.manifest.sha256) throw new Error(`Manifest ${key}: sha256 does not match the index`);
  const manifest = parseManifestJson(new TextDecoder().decode(bytes));
  if (!manifest) throw new Error(`Manifest ${key}: not readable`);
  return manifest;
}

export function toFigureSet(directory: ExerciseFiguresResponse, figureKey: string, manifest: FigureManifest): FigureSet | null {
  if (!directory.index) return null;
  return { figureKey, baseUrl: directory.base_url, index: directory.index, manifest };
}
