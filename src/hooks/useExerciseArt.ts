"use client";

import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useFeatureFlag } from "@/hooks/useFeatureFlags";
import { hasBuiltinIllustration } from "@/lib/exercises/builtinArt";
import { figureKeys, loadDirectory, loadManifest, toFigureSet } from "@/lib/exerciseFigures/client";
import { hasRenderedArt, indexEntry, renderedExercise } from "@/lib/exerciseFigures/resolve";
import type { FigureIndex, FigureSet, RenderedExercise } from "@/lib/exerciseFigures/types";
import { FIGURE_CHOICE_FLAG, RENDERED_FIGURES_FLAG, figureKey, figureOrDefault } from "@/lib/exerciseFigure";

/** The directory is read once per session and again after ten minutes (the flag's read rate). */
const DIRECTORY_STALE_MS = 10 * 60_000;

/**
 * The member's rendered figure set, or null while it loads, when the kill
 * switch is off, or when anything failed. A client that has not read the flag
 * yet counts as OFF: the built-in figures show and nothing is downloaded from
 * the CDN. Never throws.
 *
 * Whose figure: the signed-in person's own choice (or the default), also in a
 * coach's view of a client's plan. A client's choice is never requested.
 */
export function useFigureSet(): { set: FigureSet | null; pending: boolean } {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const flagOn = useFeatureFlag(RENDERED_FIGURES_FLAG);
  const wanted = figureKey(figureOrDefault(user?.exercise_figure));

  const directory = useQuery({
    queryKey: figureKeys.directory(userId),
    enabled: !!user && flagOn,
    staleTime: DIRECTORY_STALE_MS,
    retry: 1,
    queryFn: loadDirectory,
  });
  const dir = directory.data;
  const live = flagOn && !!dir?.enabled && !!dir.index;
  // Pinned by the index: a new release is a new hash, so a new cache entry.
  const entry = live && dir?.index ? indexEntry(dir.index, wanted) : null;
  const manifest = useQuery({
    queryKey: figureKeys.manifest(wanted, entry?.manifest.sha256 ?? ""),
    enabled: !!entry && !!dir,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
    queryFn: () => loadManifest(dir!, wanted),
  });

  const set = useMemo(
    () => (live && dir && manifest.data ? toFigureSet(dir, wanted, manifest.data) : null),
    [live, dir, manifest.data, wanted],
  );
  const pending = flagOn && (directory.isLoading || (!!entry && manifest.isLoading));
  return { set, pending };
}

export interface ExerciseArt {
  /** Art of any kind: rendered for this figure, or the built-in SVG. */
  has: (id: string | null | undefined) => boolean;
  /** Rendered stills for this id and the member's figure, or null (built-in stays). */
  rendered: (id: string | null | undefined) => RenderedExercise | null;
  /** The directory or manifest is still loading (stills may arrive). */
  pending: boolean;
}

/** What art exists for an exercise id, for gating call sites. Call once per component, not per row. */
export function useExerciseArt(): ExerciseArt {
  const { set, pending } = useFigureSet();
  const has = useCallback((id: string | null | undefined) => hasBuiltinIllustration(id) || hasRenderedArt(set, id), [set]);
  const rendered = useCallback((id: string | null | undefined) => renderedExercise(set, id), [set]);
  return { has, rendered, pending };
}

export interface FigureChoiceAvailability {
  /** The picker may show: both flags on and the directory loaded (the six previews come from its index). */
  available: boolean;
  baseUrl: string | null;
  index: FigureIndex | null;
}

/**
 * Whether the figure picker (onboarding step, Settings row) shows. Needs
 * `rendered_figures` AND `exercise_figure_choice` on and the directory loaded.
 * Reads the same cached directory as the art, so no extra request.
 */
export function useFigureChoice(): FigureChoiceAvailability {
  const { user } = useAuth();
  const renderedOn = useFeatureFlag(RENDERED_FIGURES_FLAG);
  const choiceOn = useFeatureFlag(FIGURE_CHOICE_FLAG);
  const directory = useQuery({
    queryKey: figureKeys.directory(user?.id ?? null),
    enabled: !!user && renderedOn && choiceOn,
    staleTime: DIRECTORY_STALE_MS,
    retry: 1,
    queryFn: loadDirectory,
  });
  const dir = directory.data;
  const available = renderedOn && choiceOn && !!dir?.enabled && !!dir.index;
  return { available, baseUrl: available ? dir!.base_url : null, index: available ? dir!.index : null };
}
