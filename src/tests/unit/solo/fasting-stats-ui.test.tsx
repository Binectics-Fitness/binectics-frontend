import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: ReactNode; href: string } & Record<string, unknown>) => <a href={href} {...rest}>{children}</a>,
}));
const fasting = vi.hoisted(() => ({ stats: vi.fn() }));
vi.mock("@/lib/api/fasting", async (o) => ({ ...(await o<typeof import("@/lib/api/fasting")>()), fastingService: fasting }));

import { FastingStatsCard } from "@/app/dashboard/member/_components/solo/FastingStatsCard";
import { weekOfLabel } from "@/lib/solo/glanceCopy";
import { fastingService as realService } from "@/lib/api/fasting";

const ok = <T,>(data: T) => ({ success: true as const, data });
const week = (week_start: string, sessions: number, hours: number) => ({ week_start, sessions, completed: sessions, hours });
const WEEKS = Array.from({ length: 12 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 8, 7 + 7 * i)).toISOString().slice(0, 10);
  return i === 11 ? week(d, 2, 33.5) : i === 5 ? week(d, 1, 16) : week(d, 0, 0);
});
const POPULATED = {
  tz: "UTC",
  all_time: { sessions: 6, completed: 4, hours: 98.25, longest_hours: 20.5, average_hours: 16.38 },
  weeks: WEEKS,
};
const EMPTY = {
  tz: "UTC",
  all_time: { sessions: 0, completed: 0, hours: 0, longest_hours: 0, average_hours: 0 },
  weeks: WEEKS.map((w) => week(w.week_start, 0, 0)),
};

let qc: QueryClient;
const renderCard = () => render(<QueryClientProvider client={qc}><FastingStatsCard /></QueryClientProvider>);

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  fasting.stats.mockReset();
});

describe("fasting stats card", () => {
  it("shows the four all-time figures from the API and nothing invented", async () => {
    fasting.stats.mockResolvedValue(ok(POPULATED));
    renderCard();
    expect(await screen.findByTestId("fast-stat-completed")).toHaveTextContent("4of 6 fasts");
    expect(screen.getByTestId("fast-stat-total")).toHaveTextContent("98.3 h");
    expect(screen.getByTestId("fast-stat-average")).toHaveTextContent("16 h 23 min");
    expect(screen.getByTestId("fast-stat-longest")).toHaveTextContent("20 h 30 min");
    expect(document.body.textContent).not.toMatch(/streak|badge|milestone|goal/i);
    expect(screen.getByRole("link", { name: "See every fast as a list" })).toHaveAttribute("href", "/dashboard/member/fasting/history");
  });

  it("sends the browser time zone and 12 weeks", async () => {
    fasting.stats.mockResolvedValue(ok(POPULATED));
    renderCard();
    await screen.findByTestId("fast-stats-figures");
    expect(fasting.stats).toHaveBeenCalledWith(Intl.DateTimeFormat().resolvedOptions().timeZone, 12);
  });

  it("draws 12 week columns, empty weeks have no bar, and the readout is one week's own figures", async () => {
    fasting.stats.mockResolvedValue(ok(POPULATED));
    renderCard();
    const strip = await screen.findByTestId("fast-stats-weeks");
    const cols = within(strip).getAllByRole("button");
    expect(cols).toHaveLength(12);
    // An empty week is a dash, not a bar; the scale tops out at 50 h (a round figure above 33.5).
    expect(cols[0].querySelector('[class*="bar"]')).toBeNull();
    expect(cols[0].querySelector('[class*="gap"]')).not.toBeNull();
    expect((cols[11].querySelector('[class*="bar"]') as HTMLElement).style.height).toBe("67%");
    expect(screen.getByTestId("fast-stats-week")).toHaveTextContent("2 fasts ended, 33.5 h");
    fireEvent.click(cols[5]);
    expect(screen.getByTestId("fast-stats-week")).toHaveTextContent("1 fast ended, 16 h");
    fireEvent.click(cols[0]);
    expect(screen.getByTestId("fast-stats-week")).toHaveTextContent("No fast");
  });

  it("explains that completed counts only completed fasts", async () => {
    fasting.stats.mockResolvedValue(ok(POPULATED));
    renderCard();
    await screen.findByTestId("fast-stats-figures");
    expect(screen.getByText(/ended as completed/)).toBeInTheDocument();
  });

  it("no fasts: an empty state with a Start a fast link, no zeros", async () => {
    fasting.stats.mockResolvedValue(ok(EMPTY));
    renderCard();
    const box = await screen.findByTestId("fast-stats-empty");
    expect(box).toHaveTextContent("No fasts yet");
    expect(within(box).getByRole("link", { name: "Start a fast" })).toHaveAttribute("href", "/dashboard/member/fasting");
    expect(screen.queryByTestId("fast-stats-figures")).toBeNull();
    expect(screen.queryByTestId("fast-stats-weeks")).toBeNull();
  });

  it("error: says so plainly and retries", async () => {
    fasting.stats.mockResolvedValueOnce({ success: false, status: 500, message: "boom" });
    renderCard();
    const box = await screen.findByTestId("fast-stats-error");
    expect(box).toHaveTextContent("We could not load this");
    expect(box.textContent).not.toMatch(/boom/);
    fasting.stats.mockResolvedValue(ok(POPULATED));
    fireEvent.click(within(box).getByRole("button", { name: "Try again" }));
    expect(await screen.findByTestId("fast-stat-total")).toBeInTheDocument();
  });
});

describe("fasting stats colour (option A: paper card, colour only on the tile and the selected week)", () => {
  it("eyebrow is fg-3 beside a fast IconTile, tiles and values are neutral, readout is bg-2", async () => {
    fasting.stats.mockResolvedValue(ok(POPULATED));
    const { container } = renderCard();
    await screen.findByTestId("fast-stats-figures");
    expect(container.querySelector("h2")).toHaveStyle({ color: "var(--fg-3)" });
    expect(container.querySelector('[data-tone="fast"]')).not.toBeNull();
    for (const k of ["completed", "total", "average", "longest"]) {
      expect(within(screen.getByTestId(`fast-stat-${k}`)).getAllByRole("definition")[0]).toHaveStyle({ color: "var(--ink)" });
    }
    expect(screen.getByTestId("fast-stats-week")).toHaveStyle({ background: "var(--bg-2)" });
    const styled = Array.from(container.querySelectorAll<HTMLElement>("[style]")).map((el) => el.getAttribute("style")).join(";");
    expect(styled).not.toMatch(/#[0-9a-f]{3,8}|oklch|rgb|--danger|--signal/i);
  });

  it("no fast colour anywhere in the card except the tile; the CSS gives only the selected bar --fast-bar", () => {
    const css = readFileSync(resolve(__dirname, "../../../app/dashboard/member/_components/solo/fasting.module.css"), "utf8");
    const own = css.slice(css.indexOf("/* Option A, labelled bars"), css.indexOf(".slider {")).replace(/\/\*[\s\S]*?\*\//g, "");
    const uses = own.split("\n").filter((l) => /--fast|--trainer/.test(l));
    expect(uses).toHaveLength(1);
    expect(uses[0]).toMatch(/colSel \.bar[^}]*--fast-bar[^}]*outline: 2px solid var\(--ink\)/);
  });

  it("the card markup has no fast token outside the IconTile", async () => {
    fasting.stats.mockResolvedValue(ok(POPULATED));
    const { container } = renderCard();
    await screen.findByTestId("fast-stats-figures");
    const tile = container.querySelector('[data-tone="fast"]') as HTMLElement;
    const clone = container.cloneNode(true) as HTMLElement;
    clone.querySelector('[data-tone="fast"]')?.remove();
    expect(clone.innerHTML).not.toMatch(/--fast/);
    expect(tile.getAttribute("style")).toMatch(/fast/);
  });

  it("the selected week keeps a non-colour cue (aria-pressed plus the outline class) and moves on click", async () => {
    fasting.stats.mockResolvedValue(ok(POPULATED));
    renderCard();
    const cols = within(await screen.findByTestId("fast-stats-weeks")).getAllByRole("button");
    expect(cols[11]).toHaveAttribute("aria-pressed", "true");
    expect(cols[11].className).toMatch(/colSel/);
    expect(cols[5].className).not.toMatch(/colSel/);
    fireEvent.click(cols[5]);
    expect(cols[5]).toHaveAttribute("aria-pressed", "true");
    expect(cols[5].className).toMatch(/colSel/);
    expect(cols[11].className).not.toMatch(/colSel/);
  });

  it("labelled bars: hint, scale in the group label, labelled lines hidden from AT, value on the selected week only, date ticks", async () => {
    fasting.stats.mockResolvedValue(ok(POPULATED));
    renderCard();
    const strip = await screen.findByTestId("fast-stats-weeks");
    expect(screen.getByText("Tap a week to read it.")).toBeInTheDocument();
    expect(strip).toHaveAttribute("aria-label", "Hours fasted each week, last 12 weeks. Hours per week, 0 to 50");
    const lines = screen.getByTestId("chart-gridlines");
    expect(lines).toHaveAttribute("aria-hidden", "true");
    expect(lines).toHaveTextContent("2550");
    const vals = screen.getAllByTestId("fast-stats-val");
    expect(vals).toHaveLength(1);
    expect(vals[0]).toHaveTextContent("33.5");
    expect(vals[0]).toHaveAttribute("aria-hidden", "true");
    fireEvent.click(within(strip).getAllByRole("button")[5]);
    expect(screen.getByTestId("fast-stats-val")).toHaveTextContent("16");
    expect(screen.getByTestId("chart-ticks")).toHaveTextContent("This week");
  });

  it("opens on the latest week WITH a fast, not an empty newest week", async () => {
    const weeks = WEEKS.map((w, i) => (i === 11 ? week(w.week_start, 0, 0) : i === 9 ? week(w.week_start, 1, 20) : w));
    fasting.stats.mockResolvedValue(ok({ ...POPULATED, weeks }));
    renderCard();
    const cols = within(await screen.findByTestId("fast-stats-weeks")).getAllByRole("button");
    expect(cols[9]).toHaveAttribute("aria-pressed", "true");
    expect(cols[11]).toHaveAttribute("aria-pressed", "false");
  });
});

describe("fasting stats copy", () => {
  it("week labels use a fixed short month (Sep, never Sept)", () => {
    expect(weekOfLabel("2026-09-07")).toBe("Week of Mon 7 Sep");
    expect(weekOfLabel("2026-11-23")).toBe("Week of Mon 23 Nov");
  });

  it("figure values never wrap", async () => {
    fasting.stats.mockResolvedValue(ok({ ...POPULATED, all_time: { ...POPULATED.all_time, longest_hours: 100, average_hours: 19.29 } }));
    renderCard();
    const longest = await screen.findByTestId("fast-stat-longest");
    expect(longest).toHaveTextContent("100 h 00 min");
    expect(longest.querySelector("dd")?.className).toMatch(/whitespace-nowrap/);
    expect(screen.getByTestId("fast-stat-average")).toHaveTextContent("19 h 17 min");
  });
});

describe("fasting stats client", () => {
  it("is on the service", () => {
    expect(typeof realService.stats).toBe("function");
  });
});
