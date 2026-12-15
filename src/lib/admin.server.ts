import { setResponseHeader } from "@tanstack/react-start/server";

export function verifyAdminKey(key: string) {
  const expected = process.env["ADMIN_KEY"]?.trim();
  if (!expected || expected.length < 8 || expected !== key.trim()) throw new Error("Kodi i administrimit nuk është i saktë.");
  setResponseHeader("Cache-Control", "no-store");
}

export async function authorizedAdmin(key: string) {
  verifyAdminKey(key);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function assertTemplateAvailable(theme: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("admin_template_settings").select("active").eq("theme", theme).maybeSingle();
  if (error) throw new Error("Dizajnet nuk mund të kontrollohen. Provoni përsëri.");
  if (data?.active === false) throw new Error("Ky dizajn është çaktivizuar për ftesat e reja.");
}