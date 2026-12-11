import { describe, expect, it } from "vitest";
import { dt } from "@/lib/dashboard-i18n";

describe("customer dashboard language", () => {
  it("follows the invitation language", () => {
    expect(dt("sq", "Lista e musafirëve")).toBe("Lista e musafirëve");
    expect(dt("en", "Lista e musafirëve")).toBe("Guest list");
    expect(dt("tr", "Lista e musafirëve")).toBe("Misafir listesi");
    expect(dt("sr", "Lista e musafirëve")).toBe("Lista gostiju");
  });
  it("uses Serbian Latin script only", () => {
    expect(dt("sr", "Kopjo lidhje për Çift")).not.toMatch(/[\u0400-\u04FF]/);
  });
  it("fills placeholders and stays Albanian outside the dashboard", () => {
    expect(dt("en", "{n} mysafirë", { n: 3 })).toBe("3 guests");
    expect(dt(null, "Ruaj")).toBe("Ruaj");
  });
});
