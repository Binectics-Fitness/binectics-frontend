/**
 * Playback model, one shared set of constants (INTEGRATION-SPEC.md section 5).
 * Stills crossfade: each stage is held for HOLD_MS and the fade takes FADE_MS
 * (ease in-out). One full cycle of two stages is 2 x (850 + 450) = 2.6 s. Tuned from the draft 700/600: a shorter overlap means less double-figure ghost.
 */
export const STAGE_HOLD_MS = 850;
export const STAGE_FADE_MS = 450;
export const STEP_MS = STAGE_HOLD_MS + STAGE_FADE_MS;

/**
 * Ping-pong order over the stage indexes: 0,1 for two stages (start, end),
 * 0,1,2,1 for three (start, mid, end -> start, mid, end, mid, ...). The cycle
 * repeats, so after the last entry it goes back to the first.
 */
export function pingPongSequence(count: number): number[] {
  if (count <= 1) return [0];
  const up = Array.from({ length: count }, (_, i) => i);
  const down = Array.from({ length: Math.max(0, count - 2) }, (_, i) => count - 2 - i);
  return [...up, ...down];
}
