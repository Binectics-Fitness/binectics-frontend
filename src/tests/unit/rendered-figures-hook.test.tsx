import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { BASE, INDEX, manifestFor } from "@/tests/fixtures/figures";

const h = vi.hoisted(() => ({
  flags: { rendered_figures: true, exercise_figure_choice: true } as Record<string, boolean>,
  user: { id: "u1", exercise_figure: null as unknown },
  get: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock("@/hooks/useFeatureFlags", () => ({ useFeatureFlag: (k: string) => h.flags[k] === true }));
vi.mock("@/lib/api/exerciseFigures", () => ({ exerciseFiguresService: { get: h.get } }));

async function sha(text: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function directory(enabled = true) {
  const dir = structuredClone(INDEX);
  for (const f of dir.figures) f.manifest.sha256 = await sha(JSON.stringify(manifestFor(f.key)));
  return { success: true, data: { enabled, base_url: BASE, index: enabled ? dir : null } };
}

const wrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  Wrapper.displayName = "TestQueryClientProvider";
  return Wrapper;
};

async function hooks() {
  return (await vi.importActual("@/hooks/useExerciseArt")) as typeof import("@/hooks/useExerciseArt");
}

beforeEach(() => {
  h.flags = { rendered_figures: true, exercise_figure_choice: true };
  h.user = { id: "u1", exercise_figure: null };
  h.get.mockReset();
  h.fetch.mockReset().mockImplementation(async (url: string) => {
    const key = /\/(\w-t\d)\/manifest/.exec(url)?.[1] ?? "a-t5";
    return new Response(JSON.stringify(manifestFor(key)), { status: 200 });
  });
  vi.stubGlobal("fetch", h.fetch);
});

describe("useExerciseArt (the real hook)", () => {
  it("loads the default figure a-t5 when the member chose none, and resolves art for it", async () => {
    h.get.mockResolvedValue(await directory());
    const { useExerciseArt } = await hooks();
    const { result } = renderHook(() => useExerciseArt(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.rendered("squat")).not.toBeNull());
    expect(h.fetch).toHaveBeenCalledTimes(1);
    expect(String(h.fetch.mock.calls[0][0])).toBe(`${BASE}/exercise-figures/v1/a-t5/manifest.123456789abc.json`);
    expect(result.current.rendered("squat")!.urls("start", "600")).toContain("/a-t5/");
    expect(result.current.has("squat")).toBe(true);
    // built-in only, no rendered art, is still art
    expect(result.current.has("chair-squat")).toBe(true);
    expect(result.current.has("wall-push-up")).toBe(false);
  });

  it("loads only the member's chosen figure", async () => {
    h.user.exercise_figure = { body: "b", tone: 3 };
    h.get.mockResolvedValue(await directory());
    const { useExerciseArt } = await hooks();
    const { result } = renderHook(() => useExerciseArt(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.rendered("squat")).not.toBeNull());
    expect(h.fetch).toHaveBeenCalledTimes(1);
    expect(String(h.fetch.mock.calls[0][0])).toContain("/b-t3/manifest");
    expect(result.current.rendered("squat")!.urls("start", "600")).toContain("/b-t3/");
  });

  it("maps a stored tone 4 to the nearest rendered tone", async () => {
    h.user.exercise_figure = { body: "a", tone: 4 };
    h.get.mockResolvedValue(await directory());
    const { useExerciseArt } = await hooks();
    const { result } = renderHook(() => useExerciseArt(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.rendered("squat")).not.toBeNull());
    expect(String(h.fetch.mock.calls[0][0])).toContain("/a-t3/manifest");
  });

  it("kill switch off in the flags: no API call and no CDN request, built-in only", async () => {
    h.flags.rendered_figures = false;
    const { useExerciseArt, useFigureChoice } = await hooks();
    const { result } = renderHook(() => ({ art: useExerciseArt(), choice: useFigureChoice() }), { wrapper: wrapper() });
    await new Promise((r) => setTimeout(r, 30));
    expect(h.get).not.toHaveBeenCalled();
    expect(h.fetch).not.toHaveBeenCalled();
    expect(result.current.art.rendered("squat")).toBeNull();
    expect(result.current.art.has("chair-squat")).toBe(true);
    expect(result.current.choice.available).toBe(false);
  });

  it("kill switch off on the server (enabled: false): nothing is downloaded", async () => {
    h.get.mockResolvedValue(await directory(false));
    const { useExerciseArt } = await hooks();
    const { result } = renderHook(() => useExerciseArt(), { wrapper: wrapper() });
    await waitFor(() => expect(h.get).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    expect(h.fetch).not.toHaveBeenCalled();
    expect(result.current.rendered("squat")).toBeNull();
  });

  it("a manifest that fails its sha256 pin is discarded: built-in figures", async () => {
    h.get.mockResolvedValue(await directory());
    h.fetch.mockImplementation(async () => new Response(JSON.stringify({ ...manifestFor("a-t5"), tampered: true }), { status: 200 }));
    const { useExerciseArt } = await hooks();
    const { result } = renderHook(() => useExerciseArt(), { wrapper: wrapper() });
    await waitFor(() => expect(h.fetch).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    expect(result.current.rendered("squat")).toBeNull();
    expect(result.current.has("chair-squat")).toBe(true);
  });

  it("a failed directory call leaves the built-in figures", async () => {
    h.get.mockResolvedValue({ success: false, message: "down" });
    const { useExerciseArt } = await hooks();
    const { result } = renderHook(() => useExerciseArt(), { wrapper: wrapper() });
    await waitFor(() => expect(h.get).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    expect(h.fetch).not.toHaveBeenCalled();
    expect(result.current.rendered("squat")).toBeNull();
  });

  it("the picker needs both flags and the loaded directory", async () => {
    h.get.mockResolvedValue(await directory());
    const { useFigureChoice } = await hooks();
    const on = renderHook(() => useFigureChoice(), { wrapper: wrapper() });
    await waitFor(() => expect(on.result.current.available).toBe(true));
    expect(on.result.current.baseUrl).toBe(BASE);
    expect(on.result.current.index?.figures).toHaveLength(6);

    h.flags.exercise_figure_choice = false;
    const off = renderHook(() => useFigureChoice(), { wrapper: wrapper() });
    await new Promise((r) => setTimeout(r, 30));
    expect(off.result.current.available).toBe(false);
  });
});
