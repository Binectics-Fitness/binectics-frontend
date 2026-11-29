import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemberDashboardShell } from "@/components/ds/MemberDashboardShell";
import { marketplaceService } from "@/lib/api/marketplace";
import { MembershipSubscriptionStatus } from "@/lib/types";

/** The one member navigation (tab bar A), for every member: no flag. */
const state = vi.hoisted(() => ({ path: "/dashboard/member" }));

vi.mock("@/contexts/OrganizationContext", () => ({
  useOptionalOrganization: () => ({ organizations: [], currentOrg: null, setCurrentOrg: vi.fn() }),
}));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "u1", role: "USER", first_name: "Ada" }, isLoading: false, logout: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => state.path,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/ds/ShellNotificationBell", () => ({ ShellNotificationBell: () => null }));
vi.mock("@/components/messaging/queries", () => ({ useMessagingUnread: () => 0 }));
vi.mock("@/hooks/useCommandBar", () => ({ openCommandBar: vi.fn() }));

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemberDashboardShell activeLabel="Home">x</MemberDashboardShell>
    </QueryClientProvider>,
  );
}

const barLabels = () =>
  within(screen.getAllByRole("navigation", { name: "Main navigation" })[0])
    .getAllByRole("link")
    .map((a) => a.textContent);

describe("member shell", () => {
  beforeEach(() => {
    state.path = "/dashboard/member";
    vi.restoreAllMocks();
    vi.spyOn(marketplaceService, "getMyMembershipSubscriptions").mockResolvedValue({ success: true, data: [] } as never);
  });

  it("has Today, Train, Progress, Messages, Me and a Log action; Explore is off the bar", async () => {
    mount();
    expect(barLabels()).toEqual(["Today", "Train", "Progress", "Messages", "Me"]);
    expect((await screen.findAllByTestId("member-centre-action"))[0].textContent).toBe("Log");
  });

  it("the Train pages get their section links", () => {
    state.path = "/dashboard/bookings";
    mount();
    const train = screen.getByRole("navigation", { name: "Train" });
    expect(within(train).getAllByRole("link").map((a) => a.textContent)).toEqual(["Plan", "Starter", "Meal plans", "Sessions", "Library"]);
    expect(within(train).getByRole("link", { name: "Sessions" }).getAttribute("aria-current")).toBe("page");
  });

  it("a gym member sees Check in", async () => {
    vi.spyOn(marketplaceService, "getMyMembershipSubscriptions").mockResolvedValue({
      success: true,
      data: [{ status: MembershipSubscriptionStatus.ACTIVE, organization_id: { _id: "g", name: "Gym", account_type: "gym_owner" } }],
    } as never);
    mount();
    expect((await screen.findAllByText("Check in"))[0]).toBeTruthy();
  });

  it("the account menu carries Privacy and sharing and Help for every member", async () => {
    mount();
    await userEvent.click(screen.getAllByRole("button", { name: "Account menu" })[0]);
    expect(screen.getByRole("menuitem", { name: "Privacy and sharing" })).toHaveAttribute("href", "/dashboard/settings/privacy");
    expect(screen.getByRole("menuitem", { name: "Help" })).toHaveAttribute("href", "/help");
  });

  it.each([
    ["/dashboard/member/billing", "Me"],
    ["/dashboard/member/requests", "Me"],
    ["/dashboard/saved-providers", "Me"],
    ["/dashboard/member/workouts", "Train"],
    ["/dashboard/member/meal-plans", "Train"],
    ["/dashboard/member/library", "Train"],
    ["/dashboard/member/activity", "Progress"],
    ["/dashboard/member/fasting", "Today"],
  ])("%s highlights %s", (path, label) => {
    state.path = path;
    mount();
    const nav = screen.getAllByRole("navigation", { name: "Main navigation" })[0];
    expect(within(nav).getByRole("link", { name: label })).toHaveAttribute("aria-current", "page");
  });
});
