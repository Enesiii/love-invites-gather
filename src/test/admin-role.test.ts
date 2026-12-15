import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { assertAdminRole } from "@/lib/admin-auth";
import type { Database } from "@/integrations/supabase/types";

const userId = "00000000-0000-4000-8000-000000000001";
function clientWith(result: { data: { role: string } | null; error: { message: string } | null }) {
  const eq = vi.fn();
  const chain = { select: () => chain, eq, maybeSingle: vi.fn().mockResolvedValue(result) };
  eq.mockReturnValue(chain);
  const from = vi.fn().mockReturnValue(chain);
  const client = { from } as unknown as SupabaseClient<Database>;
  return { client, from, eq };
}

describe("administrator role check", () => {
  it("accepts an account whose stored admin role is confirmed", async () => {
    const { client, from, eq } = clientWith({ data: { role: "admin" }, error: null });
    await expect(assertAdminRole(client, userId)).resolves.toBeUndefined();
    expect(from).toHaveBeenCalledWith("user_roles");
    expect(eq).toHaveBeenCalledWith("user_id", userId);
  });

  it.each([
    { data: null, error: null },
    { data: null, error: { message: "unavailable" } },
  ])("rejects missing roles and failed role checks", async (result) => {
    const { client } = clientWith(result);
    await expect(assertAdminRole(client, userId)).rejects.toThrow("rol administratori");
  });
});
