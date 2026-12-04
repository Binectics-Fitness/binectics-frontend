import { describe, expect, it } from "vitest";
import { featureLineHtml } from "@/components/ds/PlanCard";

describe("featureLineHtml", () => {
  it("renders **bold** as a styled strong", () => {
    expect(featureLineHtml("Up to **50** clients")).toBe(
      'Up to <strong style="color:var(--ink);font-weight:500">50</strong> clients',
    );
  });

  it("escapes markup in the line so it cannot inject elements or attributes", () => {
    const html = featureLineHtml('<img src=x onerror=alert(1)> **"><script>x</script>**');
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;img");
  });
});
