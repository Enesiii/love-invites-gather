import type { SupabaseClient } from "@supabase/supabase-js";
import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

export async function assertAdminRole(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || data !== true) throw new Error("Kjo llogari nuk ka rol administratori.");
}

// The shared admin key remains a second check in each handler. This middleware
// independently proves that the signed-in account has the stored admin role.
export const requireAdminRole = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ context, next }) => {
    await assertAdminRole(context.supabase, context.userId);
    return next({ context });
  });
