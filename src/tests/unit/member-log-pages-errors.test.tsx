import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import WorkoutLogPage from "@/app/dashboard/member/workout-log/page";
import MealLogPage from "@/app/dashboard/member/meal-log/page";
import WeightLogPage from "@/app/dashboard/member/weight-log/page";
import { progressService, type ClientProfile } from "@/lib/api/progress";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const withQuery = (ui: React.ReactElement) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } })}>
    {ui}
  </QueryClientProvider>
);

vi.mock("@/components/ds/MemberDashboardShell", () => ({
  MemberDashboardShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/Toast", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1", first_name: "Ngozi", last_name: "Eze" } }) }));

const fail = { success: false, message: "Internal server error" };
const profile = { _id: "p1", client_id: "u1" } as unknown as ClientProfile;

describe("member log pages on a failed load", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(progressService, "getMyOwnProfiles").mockResolvedValue({ success: true, data: [profile] } as never);
  });

  it("workout log shows the error, not zero sessions or an empty list", async () => {
    vi.spyOn(progressService, "getActivityReports").mockResolvedValue(fail as never);
    render(<WorkoutLogPage />);
    expect(await screen.findByText("Internal server error")).toBeInTheDocument();
    expect(screen.queryByText("Sessions · this week")).not.toBeInTheDocument();
    expect(screen.queryByText("Last 30 days")).not.toBeInTheDocument();
    expect(screen.queryByText("No workouts logged yet.")).not.toBeInTheDocument();
  });

  it("meal log shows the error, not zero meals today", async () => {
    vi.spyOn(progressService, "getMealFeedbacks").mockResolvedValue(fail as never);
    render(withQuery(<MealLogPage />));
    expect(await screen.findByText("We could not load your meals")).toBeInTheDocument();
    expect(screen.queryByText("Meals · today")).not.toBeInTheDocument();
    expect(screen.queryByText("No meals logged yet.")).not.toBeInTheDocument();
  });

  it("weight log shows the error, not empty tiles", async () => {
    vi.spyOn(progressService, "getWeightLogs").mockResolvedValue(fail as never);
    render(withQuery(<WeightLogPage />));
    expect(await screen.findByText("We could not load your weight log")).toBeInTheDocument();
    expect(screen.queryByText("Current")).not.toBeInTheDocument();
    expect(screen.queryByText("No weight logs yet.")).not.toBeInTheDocument();
  });

  it("a failed profile read is an error too (no get-or-create on a 500)", async () => {
    vi.spyOn(progressService, "getMyOwnProfiles").mockResolvedValue(fail as never);
    const create = vi.spyOn(progressService, "getOrCreateMyProfile");
    render(<WorkoutLogPage />);
    expect(await screen.findByText("Internal server error")).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it("a saved weight invalidates the cached weight queries", async () => {
    vi.spyOn(progressService, "getWeightLogs").mockResolvedValue({ success: true, data: [] } as never);
    vi.spyOn(progressService, "createWeightLog").mockResolvedValue({
      success: true,
      data: { _id: "w1", weight_kg: 72.5, recorded_at: new Date().toISOString(), logged_by: "u1" },
    } as never);
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    render(<QueryClientProvider client={client}><WeightLogPage /></QueryClientProvider>);
    await userEvent.click(await screen.findByRole("button", { name: "+ Log today" }));
    await userEvent.type(screen.getByRole("spinbutton", { name: "Weight in kg" }), "72.5");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("72.5 kg", { selector: "span" })).toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["progress", "weightLogs"] });
  });

  it("a failed load keeps the form usable, says so in plain words and offers Try again", async () => {
    const get = vi.spyOn(progressService, "getWeightLogs").mockResolvedValueOnce({ success: false, message: "Failed to fetch" } as never);
    get.mockResolvedValue({ success: true, data: [] } as never);
    render(withQuery(<WeightLogPage />));
    expect(await screen.findByText("Could not reach Binectics. Check your connection and try again.")).toBeInTheDocument();
    expect(screen.queryByText("Failed to fetch")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Log today" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No weight logs yet.")).toBeInTheDocument();
    expect(screen.queryByTestId("log-load-error")).not.toBeInTheDocument();
  });

  it("offline: Save sends nothing and keeps the typed weight", async () => {
    vi.spyOn(progressService, "getWeightLogs").mockResolvedValue({ success: true, data: [] } as never);
    const create = vi.spyOn(progressService, "createWeightLog");
    render(withQuery(<WeightLogPage />));
    await userEvent.click(await screen.findByRole("button", { name: "+ Log today" }));
    await userEvent.type(screen.getByRole("spinbutton", { name: "Weight in kg" }), "72.5");
    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true });
    act(() => { window.dispatchEvent(new Event("offline")); });
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/You are offline\. What you typed is still here/)).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Weight in kg" })).toHaveValue(72.5);
    expect(create).not.toHaveBeenCalled();
    Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true });
    act(() => { window.dispatchEvent(new Event("online")); });
  });

  const weight = (over: object = {}) => ({ _id: "w1", weight_kg: 72.5, recorded_at: new Date().toISOString(), logged_by: "u1", ...over });

  it("deletes a weight after a confirm, and treats 404 as already gone", async () => {
    vi.spyOn(progressService, "getWeightLogs").mockResolvedValue({ success: true, data: [weight(), weight({ _id: "w2", weight_kg: 73.1 })] } as never);
    const del = vi.spyOn(progressService, "deleteWeightLog").mockResolvedValue({ success: false, status: 404 } as never);
    render(withQuery(<WeightLogPage />));
    await userEvent.click(await screen.findByText("72.5 kg", { selector: "span" }));
    await userEvent.click(await screen.findByTestId("log-delete"));
    expect(del).not.toHaveBeenCalled();
    expect(await screen.findByText("Delete this weight entry?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(del).not.toHaveBeenCalled();
    await userEvent.click(screen.getByTestId("log-delete"));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Delete this weight entry?" })).getByRole("button", { name: "Delete" }));
    expect(del).toHaveBeenCalledWith("w1");
    await waitFor(() => expect(screen.queryByText("72.5 kg", { selector: "span" })).not.toBeInTheDocument());
    expect(screen.getByText("73.1 kg", { selector: "span" })).toBeInTheDocument();
  });

  it("a refused delete is said in the drawer and the weight stays", async () => {
    vi.spyOn(progressService, "getWeightLogs").mockResolvedValue({ success: true, data: [weight()] } as never);
    vi.spyOn(progressService, "deleteWeightLog").mockResolvedValue({ success: false, message: "Nope" } as never);
    render(withQuery(<WeightLogPage />));
    await userEvent.click(await screen.findByText("72.5 kg", { selector: "span" }));
    await userEvent.click(await screen.findByTestId("log-delete"));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Delete this weight entry?" })).getByRole("button", { name: "Delete" }));
    expect(await screen.findByTestId("delete-error")).toHaveTextContent("Nope");
    expect(screen.getAllByText("72.5 kg").length).toBeGreaterThan(0);
  });

  it("a weight from a health app has no Delete, only the reason", async () => {
    vi.spyOn(progressService, "getWeightLogs").mockResolvedValue({ success: true, data: [weight({ source: "health_connect" })] } as never);
    render(withQuery(<WeightLogPage />));
    await userEvent.click(await screen.findByText("72.5 kg", { selector: "span" }));
    expect(await screen.findByText(/came from a connected health app/)).toBeInTheDocument();
    expect(screen.queryByTestId("log-delete")).not.toBeInTheDocument();
  });

  it("deletes a meal after a confirm", async () => {
    const meal = { _id: "m1", meal_type: "lunch", description: "Rice and beans", meal_date: new Date().toISOString(), logged_by: "u1" };
    vi.spyOn(progressService, "getMealFeedbacks").mockResolvedValue({ success: true, data: [meal] } as never);
    const del = vi.spyOn(progressService, "deleteMealFeedback").mockResolvedValue({ success: true } as never);
    render(withQuery(<MealLogPage />));
    await userEvent.click(await screen.findByText("Rice and beans", { selector: "span" }));
    await userEvent.click(await screen.findByTestId("log-delete"));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Delete this meal?" })).getByRole("button", { name: "Delete" }));
    expect(del).toHaveBeenCalledWith("m1");
    expect(await screen.findByText("No meals logged yet.")).toBeInTheDocument();
  });
});
