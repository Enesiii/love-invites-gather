import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { assertAdminRole } from "@/lib/admin-auth";
import type { Database } from "@/integrations/supabase/types";

const userId = "00000000-0000-4000-8000-000000000001";
function clientWith(result: { data: boolean | null; error: { message: string } | null }) {
  const rpc = vi.fn().mockResolvedValue(result);
  const client = { rpc } as unknown as SupabaseClient<Database>;
  return { client, rpc };
}

describe("administrator role check", () => {
  it("accepts an account whose stored admin role is confirmed", async () => {
    const { client, rpc } = clientWith({ data: true, error: null });
    await expect(assertAdminRole(client, userId)).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledWith("has_role", { _user_id: userId, _role: "admin" });
  });

  it.each([
    { data: false, error: null },
    { data: null, error: { message: "unavailable" } },
  ])("rejects missing roles and failed role checks", async (result) => {
    const { client } = clientWith(result);
    await expect(assertAdminRole(client, userId)).rejects.toThrow("rol administratori");
  });
});
