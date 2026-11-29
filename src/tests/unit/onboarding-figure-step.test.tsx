import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { INDEX, BASE } from "@/tests/fixtures/figures";
import { MEMBER_FIGURE_STEP, clampMemberStep, memberContinueLabel, memberFinishesAt, nextMemberStep, pickedFigure, previousMemberStep } from "@/app/onboarding/_member";

/** The "Choose your figure" step: last member step, on every path, only while the picker is on. */

const h = vi.hoisted(() => ({
  params: new URLSearchParams("role=member"),
  subs: [] as unknown[],
  dismiss: vi.fn(),
  updateProfile: vi.fn(),
  updateUser: vi.fn(),
  toastError: vi.fn(),
}));

const USER = { id: "m-1", role: "USER", first_name: "Ada Grace", last_name: "Obi", is_onboarding_complete: false };

vi.mock("next/navigation", () => ({ useSearchParams: () => h.params, useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: USER, updateUser: h.updateUser, logout: vi.fn() }) }));
vi.mock("@/contexts/OrganizationContext", () => ({
  useOrganization: () => ({ organizations: [], currentOrg: null, setCurrentOrg: vi.fn(), refreshOrganizations: vi.fn(), isLoading: false }),
}));
vi.mock("@/lib/api/teams", () => ({ teamsService: { createOrganization: vi.fn() } }));
vi.mock("@/lib/api/marketplace", () => ({
  marketplaceService: { getMyMembershipSubscriptions: vi.fn(async () => ({ success: true, data: h.subs })) },
}));
vi.mock("@/lib/api/onboarding", () => ({ onboardingService: { dismiss: h.dismiss } }));
vi.mock("@/lib/api/auth", () => ({ authService: { refreshUserFromApi: vi.fn(async () => null), updateProfile: h.updateProfile } }));
vi.mock("@/lib/api/consultations", () => ({ consultationsService: {} }));
vi.mock("@/components/Toast", () => ({ toast: Object.assign(vi.fn(), { error: h.toastError, success: vi.fn() }) }));
vi.mock("@/hooks/useExerciseArt", () => ({
  useFigureChoice: () => ({ available: true, baseUrl: BASE, index: INDEX }),
  useExerciseArt: () => ({ has: () => false, rendered: () => null, pending: false }),
}));

import OnboardingPage from "@/app/onboarding/page";

const realLocation = window.location;
let landed: string;

beforeEach(() => {
  h.params = new URLSearchParams("role=member");
  h.subs = [];
  h.dismiss.mockReset().mockResolvedValue({ success: true });
  h.updateProfile.mockReset().mockResolvedValue({ success: true, data: { ...USER, exercise_figure: { body: "a", tone: 5 } } });
  h.updateUser.mockReset();
  h.toastError.mockReset();
  window.localStorage.clear();
  landed = "";
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...realLocation, replace: vi.fn(), set href(v: string) { landed = v; }, get href() { return landed; } },
  });
});
afterEach(() => Object.defineProperty(window, "location", { configurable: true, value: realLocation }));

async function pick(path: RegExp) {
  render(<OnboardingPage />);
  await screen.findByRole("heading", { name: /How would you like to start/ });
  await userEvent.click(screen.getByRole("radio", { name: path }));
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
}

describe("figure step: the step logic", () => {
  it("is last on every path and only while the picker is on", () => {
    expect(nextMemberStep(1, { startPath: "own" }, true)).toBe(2);
    expect(nextMemberStep(2, { startPath: "own" }, true)).toBe(MEMBER_FIGURE_STEP);
    expect(nextMemberStep(1, { startPath: "provider" }, true)).toBe(MEMBER_FIGURE_STEP);
    expect(nextMemberStep(1, { startPath: "invite" }, true)).toBe(MEMBER_FIGURE_STEP);
    expect(nextMemberStep(3, { startPath: "own" }, true)).toBeNull();
    // picker off: exactly as before
    expect(nextMemberStep(1, { startPath: "provider" }, false)).toBeNull();
    expect(nextMemberStep(2, { startPath: "own" }, false)).toBeNull();
    expect(memberFinishesAt(1, { startPath: "provider" }, true)).toBe(false);
    expect(memberFinishesAt(1, { startPath: "provider" })).toBe(true);
    expect(clampMemberStep(3, true)).toBe(3);
    expect(clampMemberStep(3)).toBe(2);
    expect(memberContinueLabel(3, {})).toBe("Continue");
  });

  it("Back returns to the tools only on 'on my own'", () => {
    expect(previousMemberStep(3, { startPath: "own" })).toBe(2);
    expect(previousMemberStep(3, { startPath: "provider" })).toBe(1);
  });

  it("preselects Figure A, Deep", () => {
    expect(pickedFigure({})).toEqual({ body: "a", tone: 5 });
    expect(pickedFigure({ exerciseFigure: { body: "b", tone: 3 } })).toEqual({ body: "b", tone: 3 });
  });
});

describe("figure step: the page", () => {
  it("on my own: tools, then the figure step with the default preselected; Continue saves it and lands on Today", async () => {
    await pick(/On my own/);
    await userEvent.click(await screen.findByRole("button", { name: "Continue without picking" }));
    await screen.findByRole("heading", { name: "Choose your figure" });
    expect(screen.getByText("Shown in your exercise guides.")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Figure A" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Deep skin tone" })).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByText(/gender|male|female/i)).toBeNull();
    expect(screen.queryByText(/Step \d of 2/, { selector: ".ob-progress" })).toBeNull();
    expect(h.dismiss).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(landed).toBe("/dashboard/member"));
    expect(h.updateProfile).toHaveBeenCalledWith({ exercise_figure: { body: "a", tone: 5 } });
    expect(h.updateUser).toHaveBeenCalled();
  });

  it("a changed choice is what is saved", async () => {
    await pick(/On my own/);
    await userEvent.click(await screen.findByRole("button", { name: "Continue without picking" }));
    await screen.findByRole("heading", { name: "Choose your figure" });
    await userEvent.click(screen.getByRole("radio", { name: "Figure B" }));
    await userEvent.click(screen.getByRole("radio", { name: "Medium skin tone" }));
    expect(screen.getByRole("radio", { name: "Figure B" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(landed).toBe("/dashboard/member"));
    expect(h.updateProfile).toHaveBeenCalledWith({ exercise_figure: { body: "b", tone: 3 } });
  });

  it("Skip saves nothing and still finishes", async () => {
    await pick(/On my own/);
    await userEvent.click(await screen.findByRole("button", { name: "Skip" }));
    await screen.findByRole("heading", { name: "Choose your figure" });
    await userEvent.click(screen.getByRole("button", { name: "Skip" }));
    await waitFor(() => expect(landed).toBe("/dashboard/member"));
    expect(h.updateProfile).not.toHaveBeenCalled();
  });

  it("a gym or coach path gets the step after path and then lands on Explore; Back goes to the path", async () => {
    await pick(/With a gym or coach/);
    await screen.findByRole("heading", { name: "Choose your figure" });
    expect(h.dismiss).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: /Back/ }));
    await screen.findByRole("heading", { name: /How would you like to start/ });
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "Choose your figure" });
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(landed).toBe("/marketplace"));
  });

  it("a failed save never traps: it says so and onboarding finishes", async () => {
    h.updateProfile.mockResolvedValue({ success: false, message: "nope" });
    await pick(/With a gym or coach/);
    await screen.findByRole("heading", { name: "Choose your figure" });
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(landed).toBe("/marketplace"));
    expect(h.toastError).toHaveBeenCalled();
  });

  it("a gym's member does not get the step", async () => {
    h.params = new URLSearchParams();
    h.subs = [{ status: "active", organization_id: { _id: "g1", name: "Iron House", account_type: "gym_owner" } }];
    render(<OnboardingPage />);
    await screen.findByText(/You're a member of Iron House/);
    await userEvent.click(screen.getByRole("button", { name: "Go to dashboard" }));
    await waitFor(() => expect(landed).toBe("/dashboard/member"));
    expect(screen.queryByRole("heading", { name: "Choose your figure" })).toBeNull();
    expect(h.updateProfile).not.toHaveBeenCalled();
  });
});
