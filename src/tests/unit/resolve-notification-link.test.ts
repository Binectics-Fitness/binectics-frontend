import { describe, it, expect } from "vitest";
import {
  resolveNotificationLink,
  resolveNotificationTarget,
} from "@/utils/resolveNotificationLink";
import { UserRole } from "@/lib/types";

describe("resolveNotificationLink", () => {
  it("returns /dashboard/notifications for empty actionUrl", () => {
    expect(resolveNotificationLink()).toBe("/dashboard/notifications");
    expect(resolveNotificationLink("")).toBe("/dashboard/notifications");
    expect(resolveNotificationLink(undefined)).toBe("/dashboard/notifications");
  });

  // ── Role-specific consultations ───────────────────────────
  it("routes /dashboard/consultations to trainer consultations", () => {
    expect(
      resolveNotificationLink("/dashboard/consultations", UserRole.TRAINER),
    ).toBe("/dashboard/trainer/sessions");
  });

  it("routes /dashboard/consultations to dietitian consultations", () => {
    expect(
      resolveNotificationLink("/dashboard/consultations", UserRole.DIETITIAN),
    ).toBe("/dashboard/dietitian/consultations");
  });

  it("routes /dashboard/consultations to gym-owner consultations", () => {
    expect(
      resolveNotificationLink("/dashboard/consultations", UserRole.GYM_OWNER),
    ).toBe("/dashboard/gym-owner/schedule");
  });

  it("routes /dashboard/consultations to the bookings page for USER role", () => {
    // /dashboard/bookings/consultations does not exist; the bookings page
    // shows consultations inline.
    expect(
      resolveNotificationLink("/dashboard/consultations/c1", UserRole.USER),
    ).toBe("/dashboard/bookings");
  });

  it("drops query params the remapped page cannot use", () => {
    expect(
      resolveNotificationLink(
        "/dashboard/consultations?bookingId=abc",
        UserRole.TRAINER,
      ),
    ).toBe("/dashboard/trainer/sessions");
  });

  // ── Role-specific clients ─────────────────────────────────
  it("routes /dashboard/clients to trainer clients", () => {
    expect(
      resolveNotificationLink("/dashboard/clients", UserRole.TRAINER),
    ).toBe("/dashboard/trainer/clients");
  });

  it("routes /dashboard/clients to dietitian clients", () => {
    expect(
      resolveNotificationLink(
        "/dashboard/clients?clientId=xyz",
        UserRole.DIETITIAN,
      ),
    ).toBe("/dashboard/dietitian/clients");
  });

  // ── Role-specific reviews ─────────────────────────────────
  it("routes review links to each provider's own reviews, and to notifications for a member", () => {
    expect(
      resolveNotificationLink("/dashboard/reviews?id=r1", UserRole.GYM_OWNER),
    ).toBe("/dashboard/gym-owner/reviews");
    expect(
      resolveNotificationLink("/dashboard/reviews?reviewId=r1", UserRole.TRAINER),
    ).toBe("/dashboard/trainer/reviews");
    expect(
      resolveNotificationLink("/dashboard/reviews", UserRole.DIETITIAN),
    ).toBe("/dashboard/dietitian/profile?tab=Reviews");
    expect(resolveNotificationLink("/dashboard/reviews", UserRole.USER)).toBe(
      "/dashboard/notifications",
    );
  });

  it("routes /dashboard/reviews to gym-owner reviews", () => {
    expect(
      resolveNotificationLink("/dashboard/reviews", UserRole.GYM_OWNER),
    ).toBe("/dashboard/gym-owner/reviews");
  });

  // ── Path corrections ──────────────────────────────────────
  it("routes workout links to the member workout log (no /dashboard/workouts route exists)", () => {
    expect(resolveNotificationLink("/dashboard/workout/w1")).toBe(
      "/dashboard/member/workout-log",
    );
  });

  it("routes the bare workout link to the member workout log", () => {
    expect(resolveNotificationLink("/dashboard/workout")).toBe(
      "/dashboard/member/workout-log",
    );
  });

  it("corrects /dashboard/teams to /dashboard/team", () => {
    expect(resolveNotificationLink("/dashboard/teams?teamId=t1")).toBe(
      "/dashboard/team?teamId=t1",
    );
  });

  it("drops the id from /dashboard/teams/<id> (no dynamic team page; context provides the org)", () => {
    expect(resolveNotificationLink("/dashboard/teams/org1")).toBe(
      "/dashboard/team",
    );
  });

  it("leaves /dashboard/billing as-is (it's the real, current billing page)", () => {
    expect(resolveNotificationLink("/dashboard/billing?paymentId=p1")).toBe(
      "/dashboard/billing?paymentId=p1",
    );
  });

  it("corrects /dashboard/verification to /verification", () => {
    expect(resolveNotificationLink("/dashboard/verification")).toBe(
      "/verification",
    );
  });

  it("routes a client invitation (/dashboard/professionals) to the member's Requests", () => {
    expect(resolveNotificationLink("/dashboard/professionals")).toBe(
      "/dashboard/member/requests",
    );
  });

  // ── Routes that already work (passthrough) ────────────────
  it("passes through already-correct URLs", () => {
    expect(
      resolveNotificationLink("/dashboard/dietitian/clients?profileId=abc"),
    ).toBe("/dashboard/dietitian/clients?profileId=abc");

    // These two never had pages; they now land where the content is.
    expect(resolveNotificationLink("/dashboard/nutrition/plan1")).toBe(
      "/dashboard/member/meal-plans/plan1",
    );

    expect(resolveNotificationLink("/dashboard/subscriptions?id=s1")).toBe(
      "/dashboard/member/billing",
    );

    expect(resolveNotificationLink("/dashboard/settings")).toBe(
      "/dashboard/settings",
    );

    expect(resolveNotificationLink("/dashboard/notifications")).toBe(
      "/dashboard/notifications",
    );
  });
});

describe("nudge and milestone links (API buildActionUrl)", () => {
  it("an old streak milestone opens the member's home (the legacy-link table answers first)", () => {
    expect(resolveNotificationLink("/dashboard/member/streaks", UserRole.USER)).toBe("/dashboard/member");
  });

  it("the inactivity nudge opens the member's home", () => {
    expect(resolveNotificationLink("/dashboard/member", UserRole.USER)).toBe("/dashboard/member");
  });

  it("program halfway and completed links land on the member home (no web program page)", () => {
    expect(resolveNotificationLink("/dashboard/my-programs/6abc", UserRole.USER)).toBe("/dashboard/member");
  });
});

describe("a gym ending a member's connection (CONNECTION_ENDED)", () => {
  it("opens the member home, where the My coaches card no longer lists the gym", () => {
    expect(
      resolveNotificationTarget(
        {
          type: "CONNECTION_ENDED",
          actionUrl: "/dashboard/member",
          metadata: { organizationId: "o1", profileId: "p1" },
        },
        UserRole.USER,
      ),
    ).toBe("/dashboard/member");
  });
});

describe("paid content notifications", () => {
  it.each(["CONTENT_OFFER", "CONTENT_GRANTED", "CONTENT_PURCHASED"])("%s opens the offer page", (type) => {
    expect(
      resolveNotificationTarget({ type, metadata: { itemKind: "program", itemId: "p1" }, actionUrl: "/dashboard/my-programs" }, UserRole.USER),
    ).toBe("/dashboard/member/content/programs/p1");
    expect(
      resolveNotificationTarget({ type, metadata: { itemKind: "meal_plan", itemId: "m1" } }, UserRole.USER),
    ).toBe("/dashboard/member/content/meal-plans/m1");
  });

  it("falls back to the action URL without kind and id", () => {
    expect(
      resolveNotificationTarget({ type: "CONTENT_OFFER", metadata: {}, actionUrl: "/dashboard/my-programs" }, UserRole.USER),
    ).toBe("/dashboard/member"); // the API's link, mapped by the existing legacy table
  });
});
