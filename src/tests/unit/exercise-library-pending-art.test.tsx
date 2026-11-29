import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import ExerciseLibraryView from "@/components/exercises/ExerciseLibraryView";
import { normalizeLibrary } from "@/lib/exercises/library";

const state = vi.hoisted(() => ({ pending: true, available: true }));

const library = normalizeLibrary({
  available: true,
  exercises: [
    { id: "goblet-squat", name: "Goblet Squat", category: "Squat", equipment: "dumbbells", variants: [], primary_muscles: ["Glutes"], steps: ["Step."], cues: ["Cue."], member_text_approved: true },
    { id: "barbell-deadlift", name: "Barbell Deadlift", category: "Hinge", equipment: "barbell", variants: [], primary_muscles: ["Glutes"], steps: ["Step."], cues: ["Cue."], member_text_approved: true },
  ],
});

vi.mock("@/components/programs/exerciseLibraryCache", () => ({
  loadLibrary: () =>
    Promise.resolve(
      state.available ? { status: "ready", library } : { status: "ready", library: { available: false, exercises: [] } },
    ),
}));
// goblet-squat has bundled art; barbell-deadlift has none (until the stills arrive).
vi.mock("@/hooks/useExerciseArt", () => ({
  useExerciseArt: () => ({ has: (id: string) => id === "goblet-squat", rendered: () => null, pending: state.pending }),
}));

vi.mock("@/hooks/useFeatureFlags", () => ({ useFeatureFlag: () => false }));

beforeEach(() => {
  state.pending = true;
  state.available = true;
});

describe("Library page while the figure set is still downloading", () => {
  it("does not call an exercise Text only before its stills have arrived", async () => {
    render(<ExerciseLibraryView audience="trainer" />);
    await screen.findByText("Goblet Squat");
    expect(within(screen.getByRole("button", { name: "Open Goblet Squat" })).getByText("Illustrated")).toBeTruthy();
    expect(screen.queryByText("Text only")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open Barbell Deadlift" }));
    expect(screen.queryByText(/No illustration for this exercise yet/)).toBeNull();
  });

  it("tags it Text only once the set has loaded and there is still no art", async () => {
    state.pending = false;
    render(<ExerciseLibraryView audience="trainer" />);
    await screen.findByText("Goblet Squat");
    expect(within(screen.getByRole("button", { name: "Open Barbell Deadlift" })).getByText("Text only")).toBeTruthy();
  });

  it("does not say '0 exercises' when the library is not available", async () => {
    state.available = false;
    render(<ExerciseLibraryView audience="trainer" />);
    await screen.findByText("The exercise library is not available right now.");
    expect(screen.queryByText(/0 exercises/)).toBeNull();
  });

  it("draws the keyboard focus ring inside a list row, which the rounded list would clip", async () => {
    state.pending = false;
    render(<ExerciseLibraryView audience="trainer" />);
    await screen.findByText("Goblet Squat");
    // Important suffix: the global :focus-visible rule is unlayered and would win otherwise.
    expect(screen.getByRole("button", { name: "Open Goblet Squat" }).className).toContain("focus-visible:-outline-offset-2!");
  });
});
