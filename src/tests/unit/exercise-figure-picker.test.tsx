import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { BASE, INDEX } from "@/tests/fixtures/figures";
import { ExerciseFigurePicker } from "@/components/ExerciseFigurePicker";
import type { ExerciseFigure } from "@/lib/exerciseFigure";

const h = vi.hoisted(() => ({
  user: { id: "u1", role: "USER", exercise_figure: null as unknown },
  choice: { available: true } as { available: boolean },
  updateProfile: vi.fn(),
  updateUser: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: h.user, updateUser: h.updateUser }) }));
vi.mock("@/hooks/useExerciseArt", () => ({
  useFigureChoice: () => ({ available: h.choice.available, baseUrl: BASE, index: INDEX }),
}));
vi.mock("@/lib/api/auth", () => ({ authService: { updateProfile: h.updateProfile } }));
vi.mock("@/components/Toast", () => ({ toast: { success: h.success, error: h.error } }));

import { ExerciseFigureCard } from "@/components/ExerciseFigureCard";

function Harness({ start = { body: "a", tone: 5 } as ExerciseFigure }) {
  const [v, setV] = useState(start);
  return <ExerciseFigurePicker value={v} onChange={setV} baseUrl={BASE} index={INDEX} />;
}

describe("ExerciseFigurePicker", () => {
  it("is two figure radios and three skin-tone radios, with spoken names and no 'gender' wording", () => {
    render(<Harness />);
    expect(screen.getByRole("radiogroup", { name: "Figure" })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Skin tone" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio").map((r) => r.getAttribute("aria-label"))).toEqual([
      "Figure A", "Figure B", "Fair skin tone", "Medium skin tone", "Deep skin tone",
    ]);
    expect(document.body.textContent).not.toMatch(/gender|male|female|wolf/i);
  });

  it("each card is a live preview in the chosen tone, from the index (no manifest fetch)", async () => {
    render(<Harness />);
    const imgs = () => Array.from(document.querySelectorAll("img")).map((i) => i.getAttribute("src"));
    expect(imgs()).toEqual([
      expect.stringContaining("/a-t5/preview-a-t5--192--light."),
      expect.stringContaining("/b-t5/preview-b-t5--192--light."),
    ]);
    await userEvent.click(screen.getByRole("radio", { name: "Medium skin tone" }));
    expect(imgs()).toEqual([expect.stringContaining("/a-t3/"), expect.stringContaining("/b-t3/")]);
    expect(document.querySelector("img")?.getAttribute("srcset")).toContain("--600--light.");
    expect(document.querySelector("img")?.getAttribute("alt")).toBe("");
  });

  it("selection is shown by an ink border and aria-checked", async () => {
    render(<Harness />);
    const a = screen.getByRole("radio", { name: "Figure A" });
    const b = screen.getByRole("radio", { name: "Figure B" });
    expect(a).toHaveAttribute("aria-checked", "true");
    expect(a.style.border).toContain("var(--ink)");
    await userEvent.click(b);
    expect(b).toHaveAttribute("aria-checked", "true");
    expect(a).toHaveAttribute("aria-checked", "false");
    expect(b.style.border).toContain("var(--ink)");
  });

  it("a preview that fails leaves a plain tile, never another figure", () => {
    render(<Harness />);
    fireEvent.error(document.querySelectorAll("img")[0]);
    expect(document.querySelectorAll("img")).toHaveLength(1);
    expect(screen.getByRole("radio", { name: "Figure A" })).toBeInTheDocument();
  });
});

describe("ExerciseFigureCard", () => {
  beforeEach(() => {
    h.user = { id: "u1", role: "USER", exercise_figure: null };
    h.choice.available = true;
    h.updateProfile.mockReset().mockResolvedValue({ success: true, data: { ...h.user, exercise_figure: { body: "b", tone: 3 } } });
    h.updateUser.mockReset();
    h.success.mockReset();
    h.error.mockReset();
  });

  it("shows nothing while the picker is off (kill switch or choice flag)", () => {
    h.choice.available = false;
    const { container } = render(<ExerciseFigureCard />);
    expect(container.innerHTML).toBe("");
  });

  it("starts on the saved figure (the default when none), Save is disabled until something changes", async () => {
    render(<ExerciseFigureCard />);
    expect(screen.getByRole("heading", { name: "Exercise figure" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Figure A" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Deep skin tone" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: "Save figure" })).toBeDisabled();
  });

  it("saves through PATCH /auth/profile exercise_figure, updates the user and confirms with a toast", async () => {
    render(<ExerciseFigureCard />);
    await userEvent.click(screen.getByRole("radio", { name: "Figure B" }));
    await userEvent.click(screen.getByRole("radio", { name: "Medium skin tone" }));
    await userEvent.click(screen.getByRole("button", { name: "Save figure" }));
    await waitFor(() => expect(h.success).toHaveBeenCalledWith("Saved"));
    expect(h.updateProfile).toHaveBeenCalledWith({ exercise_figure: { body: "b", tone: 3 } });
    expect(h.updateUser).toHaveBeenCalled();
  });

  it("says so on a failed save and keeps the choice", async () => {
    h.updateProfile.mockResolvedValue({ success: false, message: "Server said no" });
    render(<ExerciseFigureCard />);
    await userEvent.click(screen.getByRole("radio", { name: "Figure B" }));
    await userEvent.click(screen.getByRole("button", { name: "Save figure" }));
    await waitFor(() => expect(h.error).toHaveBeenCalledWith("Server said no"));
    expect(screen.getByRole("radio", { name: "Figure B" })).toHaveAttribute("aria-checked", "true");
  });

  it("shows the saved choice of an existing member", () => {
    h.user = { id: "u1", role: "USER", exercise_figure: { body: "b", tone: 1 } };
    render(<ExerciseFigureCard />);
    expect(screen.getByRole("radio", { name: "Figure B" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Fair skin tone" })).toHaveAttribute("aria-checked", "true");
  });
});
