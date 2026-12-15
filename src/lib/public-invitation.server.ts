import { setResponseHeader } from "@tanstack/react-start/server";
import { coverProxyUrl } from "@/lib/private-media";
import { isPublicInvitation } from "@/lib/invitation-url";

// The Data API is closed to visitors. Return only the guest-safe projection after all gates pass.
// Every gate (activation, order status, archive, pause, expiry) in one place,
// so the page and the cover-photo route can never disagree.
export async function publicInvitationRow(identity: { id: string } | { number: string }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let query = supabaseAdmin.from("invitations").select(
    "id, language, category, parents, music, maps_url, partner_one, partner_two, event_date, event_time, venue, address, message, theme, closed_at, cover_path, cover_pos_x, cover_pos_y, cover_zoom, public_number, canonical_path, activated_at, archived_at",
  ).not("activated_at", "is", null).is("archived_at", null).is("closed_at", null);
  query = "id" in identity ? query.eq("id", identity.id) : query.eq("public_number", identity.number.toUpperCase());
  const { data: row, error } = await query.maybeSingle();
  if (error) throw new Error("Ftesa nuk u ngarkua. Provoni përsëri.");
  if (!row) return null;
  const order = await supabaseAdmin.from("payment_orders").select("status").eq("invitation_id", row.id).maybeSingle();
  if (order.error) throw new Error("Ftesa nuk u ngarkua. Provoni përsëri.");
  if (!isPublicInvitation(row, order.data?.status ?? null)) return null;
  if (!row.canonical_path || !row.public_number) throw new Error("Ftesa nuk u ngarkua. Provoni përsëri.");
  return { ...row, canonical_path: row.canonical_path, public_number: row.public_number };
}

export async function readPublicInvitation(identity: { id: string } | { number: string }) {
  setResponseHeader("Cache-Control", "private, no-store");
  const row = await publicInvitationRow(identity);
  if (!row) return null;
  const { cover_path, activated_at: _a, archived_at: _b, ...rest } = row;
  const cover_url = cover_path ? coverProxyUrl("p", row.public_number, cover_path) : null;
  return { ...rest, canonical_path: row.canonical_path, public_number: row.public_number, cover_url, gallery: [] as string[] };
}
