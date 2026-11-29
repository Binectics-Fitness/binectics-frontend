import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ExploreCard, type ExploreListing } from "@/components/marketplace/explore/ExploreCard";

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element, @typescript-eslint/no-unused-vars
  default: ({ fill, ...p }: Record<string, unknown>) => <img {...(p as object)} alt={String(p.alt ?? "")} />,
}));
vi.mock("@/components/marketplace/SaveListingButton", () => ({ SaveListingButton: () => null }));

const base: ExploreListing = {
  _id: "l1",
  account_type: "personal_trainer",
  headline: "Strength coach",
  average_rating: 0,
  review_count: 0,
  professional: { _id: "p", first_name: "Kemi", last_name: "Adeyemi" },
};

describe("ExploreCard picture", () => {
  it("shows the first gallery photo the list sends for a solo coach", () => {
    render(<ExploreCard l={{ ...base, photos: ["https://res.cloudinary.com/x/a.jpg", "https://res.cloudinary.com/x/b.jpg"] }} />);
    expect(screen.getByRole("img", { name: "Kemi Adeyemi" }).getAttribute("src")).toBe("https://res.cloudinary.com/x/a.jpg");
  });

  it("falls back to the role pattern when the picture fails to load", () => {
    render(<ExploreCard l={{ ...base, photos: ["https://res.cloudinary.com/x/gone.jpg"] }} />);
    fireEvent.error(screen.getByRole("img", { name: "Kemi Adeyemi" }));
    expect(screen.queryByRole("img", { name: "Kemi Adeyemi" })).toBeNull();
    expect(screen.getByText(/trainer · Kemi Adeyemi/i)).toBeTruthy();
  });

  it("falls back from a broken photo to the avatar, then to the pattern", () => {
    render(<ExploreCard l={{ ...base, photos: ["https://res.cloudinary.com/x/gone.jpg"], profile_image: "https://res.cloudinary.com/x/me.jpg" }} />);
    fireEvent.error(screen.getByRole("img", { name: "Kemi Adeyemi" }));
    const avatar = document.querySelector('img[src="https://res.cloudinary.com/x/me.jpg"]')!;
    fireEvent.error(avatar);
    expect(document.querySelector("img")).toBeNull();
  });
});
