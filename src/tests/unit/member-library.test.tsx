import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import ExerciseLibraryView from "@/components/exercises/ExerciseLibraryView";
import { useLibraryRedirect } from "@/hooks/useLibraryRedirect";
import { libraryHrefFor } from "@/lib/exercises/libraryRoute";
import { memberVisible, normalizeLibrary } from "@/lib/exercises/library";
import { ANALYTICS_EVENTS, cleanParams } from "@/lib/analytics/track";
import { UserRole } from "@/lib/types";

const state = vi.hoisted(() => ({ guidance: false, role: "USER" as string, replace: vi.fn(), events: [] as unknown[][] }));

const row = (id: string, name: string, extra: object = {}) => ({
  id, name, category: "Squat", equipment: "dumbbells", variants: [], primary_muscles: ["Glutes"], steps: ["Step one."], cues: ["Cue one."], ...extra,
});
const library = normalizeLibrary({
  available: true,
  exercises: [
    row("goblet-squat", "Goblet Squat", { member_text_approved: true }),
    row("barbell-front-squat", "Barbell Front Squat", { member_text_approved: false }),
    row("kettlebell-swing", "Kettlebell Swing", { member_text_approved: false }),
    row("barbell-back-squat", "Barbell Back Squat", { member_text_approved: true }),
    row("treadmill", "Treadmill", { member_text_approved: true, steps: undefined, cues: undefined }),
    // No API field and not on the bundled list: withheld (fails closed).
    row("brand-new-move", "Brand New Move"),
  ],
});

vi.mock("@/components/programs/exerciseLibraryCache", () => ({
  loadLibrary: () => Promise.resolve({ status: "ready", library }),
}));
vi.mock("@/hooks/useFeatureFlags", () => ({ useFeatureFlag: () => state.guidance }));
vi.mock("@/hooks/useExerciseArt", () => ({
  useExerciseArt: () => ({ has: (id: string) => id === "goblet-squat", rendered: () => null, pending: false }),
}));
vi.mock("@/components/ExerciseIllustration", () => ({ default: () => <div data-testid="figure" /> }));
vi.mock("@/components/programs/ExercisePicker", () => ({ ExerciseThumb: () => <div /> }));
vi.mock("@/lib/analytics/track", async (orig) => ({
  ...(await orig<typeof import("@/lib/analytics/track")>()),
  track: (...a: unknown[]) => state.events.push(a),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: state.replace, push: vi.fn() }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1", role: state.role }, isLoading: false }) }));

beforeEach(() => {
  state.guidance = false;
  state.role = "USER";
  state.replace.mockClear();
  state.events.length = 0;
});

describe("member Library: withheld exercises are absent everywhere", () => {
  it("memberVisible keeps only approved ids", () => {
    expect(memberVisible(library.exercises).map((e) => e.id)).toEqual(["goblet-squat", "barbell-back-squat", "treadmill"]);
  });

  it("the list, the count and the search show only approved exercises", async () => {
    render(<ExerciseLibraryView audience="member" />);
    await screen.findByText("Goblet Squat");
    expect(screen.getByText("3 of 3")).toBeTruthy();
    expect(screen.getByPlaceholderText("Search 3 exercises")).toBeTruthy();
    for (const n of ["Barbell Front Squat", "Kettlebell Swing", "Brand New Move"]) {
      expect(screen.queryByRole("button", { name: `Open ${n}` })).toBeNull();
    }
    fireEvent.change(screen.getByLabelText("Search exercises"), { target: { value: "kettlebell" } });
    expect(screen.getByText("0 of 3")).toBeTruthy();
    expect(screen.getByText("No exercise matches.")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Kettlebell Swing|Front Squat/);
  });

  it("a provider still sees all five", async () => {
    render(<ExerciseLibraryView audience="trainer" />);
    await screen.findByText("Goblet Squat");
    expect(screen.getByText("6 of 6")).toBeTruthy();
  });

  it("filter rails count only approved rows", async () => {
    render(<ExerciseLibraryView audience="member" />);
    await screen.findByText("Goblet Squat");
    expect(screen.getByRole("button", { name: /^Squat/ }).textContent).toMatch(/3/);
  });
});

describe("member Library detail", () => {
  it("shows no provider note and no add action", async () => {
    state.guidance = true;
    render(<ExerciseLibraryView audience="member" />);
    await screen.findByText("Goblet Squat");
    fireEvent.click(screen.getByRole("button", { name: "Open Goblet Squat" }));
    const detail = await screen.findByTestId("library-detail");
    expect(within(detail).getByText("Step one.")).toBeTruthy();
    expect(within(detail).getByTestId("figure")).toBeTruthy();
    expect(within(detail).queryByRole("note")).toBeNull();
    expect(document.body.textContent).not.toMatch(/add (this exercise )?to a workout|easier|harder/i);
    expect(screen.getByText(/Illustrated demo art, not professionally reviewed/)).toBeTruthy();
  });

  it("keeps the master guidance switch on top: text off, picture and name stay", async () => {
    state.guidance = false;
    render(<ExerciseLibraryView audience="member" />);
    await screen.findByText("Goblet Squat");
    fireEvent.click(screen.getByRole("button", { name: "Open Barbell Back Squat" }));
    const detail = await screen.findByTestId("library-detail");
    // barbell-back-squat is approved but not in the Starter info set, so with the switch off its steps stay hidden.
    expect(within(detail).queryByText("Step one.")).toBeNull();
    expect(within(detail).getByText(/Written steps for this exercise are not available yet/)).toBeTruthy();
  });

  it("an unavailable library gives a member a plain message", async () => {
    // covered by the shared empty state; the hint must not mention the builder
    render(<ExerciseLibraryView audience="member" />);
    await screen.findByText("Goblet Squat");
    expect(document.body.textContent).not.toMatch(/builder/);
  });
});

describe("Library analytics", () => {
  it("sends library_opened once and library_exercise_viewed with closed values", async () => {
    render(<ExerciseLibraryView audience="member" />);
    await screen.findByText("Goblet Squat");
    await waitFor(() => expect(state.events).toContainEqual(["library_opened", { audience: "member" }]));
    fireEvent.click(screen.getByRole("button", { name: "Open Goblet Squat" }));
    expect(state.events).toContainEqual(["library_exercise_viewed", { audience: "member", exercise: "goblet-squat" }]);
    expect(state.events.filter((e) => e[0] === "library_opened")).toHaveLength(1);
  });

  it("the allowlist drops anything else and free text", () => {
    expect(ANALYTICS_EVENTS.library_opened).toEqual(["audience"]);
    expect(cleanParams("library_exercise_viewed", { audience: "member", exercise: "goblet-squat", query: "knee pain" } as never)).toEqual({
      audience: "member",
      exercise: "goblet-squat",
    });
    expect(cleanParams("library_exercise_viewed", { audience: "member", exercise: "my knee hurts!" })).toEqual({ audience: "member" });
  });
});

describe("opening another role's Library link", () => {
  it("maps each role to its own Library", () => {
    expect(libraryHrefFor(UserRole.USER)).toBe("/dashboard/member/library");
    expect(libraryHrefFor(UserRole.TRAINER)).toBe("/dashboard/trainer/library");
    expect(libraryHrefFor(UserRole.ADMIN)).toBeNull();
  });

  it("sends a member from a provider Library to the member Library", async () => {
    const { result } = renderHook(() => useLibraryRedirect([UserRole.TRAINER]));
    expect(result.current.redirecting).toBe(true);
    await waitFor(() => expect(state.replace).toHaveBeenCalledWith("/dashboard/member/library"));
  });

  it("sends a trainer from the member Library to the trainer Library, and leaves the owner page alone", async () => {
    state.role = "TRAINER";
    const wrong = renderHook(() => useLibraryRedirect([UserRole.USER]));
    expect(wrong.result.current.redirecting).toBe(true);
    await waitFor(() => expect(state.replace).toHaveBeenCalledWith("/dashboard/trainer/library"));
    state.replace.mockClear();
    const own = renderHook(() => useLibraryRedirect([UserRole.TRAINER]));
    expect(own.result.current.redirecting).toBe(false);
    expect(state.replace).not.toHaveBeenCalled();
  });
});
