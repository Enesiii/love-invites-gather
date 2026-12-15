import { describe, expect, it } from "vitest";
import { csvCell } from "@/lib/csv";
import { requireRsvpProof, rsvpProof } from "@/lib/rsvp-proof.server";

describe("spreadsheet export cells", () => {
  it.each(["=1+1", "+1", "-1", "@SUM(A1)", " =HYPERLINK(\"x\")"])("neutralizes the formula %s", value => {
    expect(csvCell(value).startsWith("\"'")).toBe(true);
  });
  it("keeps ordinary text and escapes quotes", () => {
    expect(csvCell('Ana "B"')).toBe('"Ana ""B"""');
  });
});

describe("RSVP follow-up proof", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  it("accepts the proof issued for that RSVP", async () => {
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ??= "test-secret";
    await expect(requireRsvpProof(id, await rsvpProof(id))).resolves.toBeUndefined();
  });
  it("rejects a proof issued for another RSVP or a made-up one", async () => {
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ??= "test-secret";
    const other = await rsvpProof("00000000-0000-4000-8000-000000000002");
    await expect(requireRsvpProof(id, other)).rejects.toThrow();
    await expect(requireRsvpProof(id, "x".repeat(43))).rejects.toThrow();
  });
});
