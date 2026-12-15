import type { CoverKind } from "@/lib/private-media";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUBLIC_NUMBER = /^fd-\d{4}-\d{6,9}$/i;

// Resolves the cover file only while the same gate that shows the page passes.
export async function coverPathFor(kind: CoverKind, ref: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (kind === "p") {
    if (!PUBLIC_NUMBER.test(ref)) return null;
    const { publicInvitationRow } = await import("@/lib/public-invitation.server");
    return (await publicInvitationRow({ number: ref }))?.cover_path ?? null;
  }
  if (!UUID.test(ref)) return null;
  if (kind === "m") {
    const { data } = await supabaseAdmin
      .from("invitations")
      .select("cover_path")
      .eq("manage_token", ref)
      .is("archived_at", null)
      .not("activated_at", "is", null)
      .maybeSingle();
    return data?.cover_path ?? null;
  }
  const { data: order } = await supabaseAdmin
    .from("payment_orders")
    .select("invitation_id")
    .eq("access_token", ref)
    .maybeSingle();
  if (!order) return null;
  const { data } = await supabaseAdmin
    .from("invitations")
    .select("cover_path")
    .eq("id", order.invitation_id)
    .is("archived_at", null)
    .maybeSingle();
  return data?.cover_path ?? null;
}

const noStore = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export function mediaNotFound() {
  return new Response("Not found", { status: 404, headers: noStore });
}

export async function privateFileResponse(path: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.storage.from("event-photos").download(path);
  if (error || !data) return mediaNotFound();
  return new Response(data.stream(), {
    headers: { ...noStore, "Content-Type": data.type || "application/octet-stream" },
  });
}

// Admin files: signed-in account with the stored admin role plus the admin code.
export async function adminFilePath(request: Request, invitationId: string, file: string) {
  const { adminKeyMatches } = await import("@/lib/admin.server");
  if (!adminKeyMatches(request.headers.get("x-admin-key") ?? "")) return null;
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const url = process.env["SUPABASE_URL"];
  const anon = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (token.split(".").length !== 3 || !url || !anon) return null;
  const { createClient } = await import("@supabase/supabase-js");
  const { assertAdminRole } = await import("@/lib/admin-auth");
  type Db = import("@/integrations/supabase/types").Database;
  const client = createClient<Db>(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const claims = await client.auth.getClaims(token);
  const userId = claims.data?.claims?.sub;
  if (claims.error || !userId) return null;
  try {
    await assertAdminRole(client, userId);
  } catch {
    return null;
  }
  if (!UUID.test(invitationId)) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (file === "cover") {
    const { data } = await supabaseAdmin.from("invitations").select("cover_path").eq("id", invitationId).maybeSingle();
    return data?.cover_path ?? null;
  }
  if (!UUID.test(file)) return null;
  const { data } = await supabaseAdmin
    .from("event_photos")
    .select("path")
    .eq("id", file)
    .eq("invitation_id", invitationId)
    .maybeSingle();
  return data?.path ?? null;
}
