import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { setFor } from "@/tests/fixtures/figures";
import type { FigureSet } from "@/lib/exerciseFigures/types";
import { hasRenderedArt, renderedExercise } from "@/lib/exerciseFigures/resolve";

const h = vi.hoisted(() => ({ set: null as FigureSet | null, reduced: false }));

vi.mock("@/hooks/useExerciseArt", async () => {
  const builtin = await import("@/lib/exercises/builtinArt");
  const resolve = await import("@/lib/exerciseFigures/resolve");
  return {
    useExerciseArt: () => ({
      has: (id: string | null | undefined) => builtin.hasBuiltinIllustration(id) || resolve.hasRenderedArt(h.set, id),
      rendered: (id: string | null | undefined) => resolve.renderedExercise(h.set, id),
      pending: false,
    }),
  };
});

import ExerciseIllustration from "@/components/ExerciseIllustration";

function loadAll(container: HTMLElement) {
  container.querySelectorAll("img").forEach((img) => {
    if (img.getAttribute("src")?.includes("cdn.test")) fireEvent.load(img);
  });
}
const rendered = (c: HTMLElement) => Array.from(c.querySelectorAll("img")).filter((i) => i.getAttribute("src")?.includes("cdn.test"));
const opacities = (c: HTMLElement) => rendered(c).map((i) => i.style.opacity);

beforeEach(() => {
  vi.useFakeTimers();
  h.set = setFor("b-t3");
  h.reduced = false;
  window.matchMedia = ((q: string) => ({
    matches: h.reduced && q.includes("reduce"),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  vi.useRealTimers();
});

describe("ExerciseIllustration with rendered figures", () => {
  it("shows the built-in figure first, then the rendered stills once loaded", () => {
    const { container } = render(<ExerciseIllustration mediaId="squat" name="Squat" />);
    const box = container.firstElementChild as HTMLElement;
    expect(box.getAttribute("data-art")).toBe("rendered");
    const builtin = container.querySelector("picture img") as HTMLImageElement;
    expect(builtin.style.opacity).toBe("1");
    loadAll(container);
    expect(builtin.style.opacity).toBe("0");
  });

  it("uses the manifest URLs: 600 with a 1200 srcset on the detail view, lazy, with the exercise name as the only alt", () => {
    const { container } = render(<ExerciseIllustration mediaId="squat" name="Squat" />);
    const [start, end] = rendered(container);
    expect(start.getAttribute("src")).toContain("/b-t3/squat--start--600--light.");
    expect(start.getAttribute("srcset")).toContain("squat--start--1200--light.");
    expect(end.getAttribute("src")).toContain("squat--end--600--light.");
    expect(start.getAttribute("loading")).toBe("lazy");
    expect(start.getAttribute("alt")).toBe("");
    const box = container.firstElementChild as HTMLElement;
    expect(box.getAttribute("role")).toBe("img");
    expect(box.getAttribute("aria-label")).toBe("Squat");
  });

  it("keeps the box 4:3 so nothing shifts when the stills arrive", () => {
    const { container } = render(<ExerciseIllustration mediaId="squat" />);
    expect((container.firstElementChild as HTMLElement).style.aspectRatio).toBe("4 / 3");
  });

  it("crossfades start and end on a timer once both are loaded, and ping-pongs", () => {
    const { container } = render(<ExerciseIllustration mediaId="squat" />);
    loadAll(container);
    expect(opacities(container)).toEqual(["1", "0"]);
    act(() => void vi.advanceTimersByTime(1300));
    expect(opacities(container)).toEqual(["0", "1"]);
    act(() => void vi.advanceTimersByTime(1300));
    expect(opacities(container)).toEqual(["1", "0"]);
  });

  it("does not animate before the second still has loaded", () => {
    const { container } = render(<ExerciseIllustration mediaId="squat" />);
    fireEvent.load(rendered(container)[0]);
    act(() => void vi.advanceTimersByTime(5000));
    expect(opacities(container)).toEqual(["1", "0"]);
  });

  it("burpee passes through the mid still: start, mid, end, mid, start", () => {
    const { container } = render(<ExerciseIllustration mediaId="burpee" />);
    expect(rendered(container)).toHaveLength(3);
    loadAll(container);
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      seen.push(container.firstElementChild!.getAttribute("data-stage")!);
      act(() => void vi.advanceTimersByTime(1300));
    }
    expect(seen).toEqual(["start", "mid", "end", "mid", "start"]);
  });

  it("a hold-only exercise shows one still and never animates", () => {
    const { container } = render(<ExerciseIllustration mediaId="plank" />);
    expect(rendered(container)).toHaveLength(1);
    expect(rendered(container)[0].getAttribute("src")).toContain("plank--hold--600");
    loadAll(container);
    act(() => void vi.advanceTimersByTime(10000));
    expect(opacities(container)).toEqual(["1"]);
  });

  it("reduced motion shows the first still only, with no transition", () => {
    h.reduced = true;
    const { container } = render(<ExerciseIllustration mediaId="squat" />);
    expect(rendered(container)).toHaveLength(1);
    expect(rendered(container)[0].getAttribute("src")).toContain("squat--start--");
    loadAll(container);
    act(() => void vi.advanceTimersByTime(10000));
    expect(rendered(container)[0].style.transition).toBe("");
  });

  it("list sizes use the small files and show the first still only", () => {
    const thumb = render(<ExerciseIllustration mediaId="squat" size="thumb" fitParent />);
    expect(rendered(thumb.container)).toHaveLength(1);
    expect(rendered(thumb.container)[0].getAttribute("src")).toContain("squat--start--thumb--light.");
    expect(rendered(thumb.container)[0].getAttribute("srcset")).toBeNull();
    const card = render(<ExerciseIllustration mediaId="squat" size="card" fitParent />);
    expect(rendered(card.container)[0].getAttribute("src")).toContain("squat--start--192--light.");
  });

  it("falls back to the built-in figure when a download fails, and does not ask for it again", () => {
    const first = render(<ExerciseIllustration mediaId="chair-squat" />);
    // chair-squat is not in the fixture manifest: built-in only
    expect(first.container.firstElementChild!.getAttribute("data-art")).toBe("builtin");
    first.unmount();

    h.set!.manifest.exercises["goblet-squat"] = h.set!.manifest.exercises.squat;
    const failing = render(<ExerciseIllustration mediaId="goblet-squat" />);
    expect(failing.container.firstElementChild!.getAttribute("data-art")).toBe("rendered");
    fireEvent.error(rendered(failing.container)[0]);
    const box = failing.container.firstElementChild as HTMLElement;
    expect(box.getAttribute("data-art")).toBe("builtin");
    expect(rendered(failing.container)).toHaveLength(0);
    expect((failing.container.querySelector("picture img") as HTMLImageElement).style.opacity).toBe("1");
    failing.unmount();

    const again = render(<ExerciseIllustration mediaId="goblet-squat" />);
    expect(again.container.firstElementChild!.getAttribute("data-art")).toBe("builtin");
    expect(rendered(again.container)).toHaveLength(0);
  });

  it("with the kill switch off (no rendered set) it is the built-in art, as before", () => {
    h.set = null;
    const { container } = render(<ExerciseIllustration mediaId="chair-squat" />);
    expect(container.querySelector("picture img")?.getAttribute("src")).toBe("/exercises/chair-squat.svg");
    expect(container.querySelector("img")?.getAttribute("alt")).toMatch(/squat/i);
    expect(rendered(container)).toHaveLength(0);
  });

  it("renders nothing for an exercise with no art of either kind", () => {
    const { container } = render(<ExerciseIllustration mediaId="wall-push-up" />);
    expect(container.innerHTML).toBe("");
    expect(hasRenderedArt(h.set, "wall-push-up")).toBe(false);
    expect(renderedExercise(h.set, "wall-push-up")).toBeNull();
  });

  it("stops the timer when it is unmounted", () => {
    const { container, unmount } = render(<ExerciseIllustration mediaId="squat" />);
    loadAll(container);
    unmount();
    expect(() => act(() => void vi.advanceTimersByTime(5000))).not.toThrow();
  });
});
