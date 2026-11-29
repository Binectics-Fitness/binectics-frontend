import { EXERCISE_ILLUSTRATION_LABELS } from "./illustrations";

/** Whether the bundled (built-in) SVG illustration exists for a media id. */
export function hasBuiltinIllustration(mediaId?: string | null): boolean {
  return !!mediaId && Object.prototype.hasOwnProperty.call(EXERCISE_ILLUSTRATION_LABELS, mediaId);
}

/** "incline-push-up" -> "Incline push up". Alt text when the caller has no display name. */
export function humanizeExerciseId(id: string): string {
  const words = id.replace(/--/g, " ").replace(/-/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Exercise";
}
