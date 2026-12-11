import { describe, expect, it } from "vitest";
import { panelManifest } from "@/lib/panel-manifest";

describe("panel Home Screen shortcut", () => {
  it("opens the exact invitation panel instead of the homepage", () => {
    const token = "123e4567-e89b-42d3-a456-426614174000";
    const manifest = panelManifest(token);
    expect(manifest.start_url).toBe(`/menaxho/${token}`);
    expect(manifest.id).toBe(`/menaxho/${token}`);
    expect(manifest.display).toBe("standalone");
  });
});
