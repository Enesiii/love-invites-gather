// Njoftime push vetëm për pronarin e ftesës kur një mysafir dërgon RSVP.
import { sendWebPush } from "@/lib/web-push.server";

export function ownerRsvpPayload(
  names: { partner_one: string; partner_two: string },
  rsvp: { guest_name: string; attending: boolean; note: string | null },
  url: string,
) {
  const lines = [`Mysafiri: ${rsvp.guest_name}`, `Përgjigja: ${rsvp.attending ? "Do të vij" : "Nuk mund të vij"}`];
  const note = rsvp.note?.trim();
  if (note) lines.push(`Mesazhi: “${note}”`);
  return { title: `RSVP e re – ${names.partner_one} & ${names.partner_two}`, body: lines.join("\n"), url };
}

export async function notifyOwnerOfRsvp(rsvpId: string) {
  const vapidPublic = process.env["VAPID_PUBLIC_KEY"]?.trim();
  const vapidPrivate = process.env["VAPID_PRIVATE_KEY"]?.trim();
  if (!vapidPublic || !vapidPrivate) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: rsvp } = await supabaseAdmin
    .from("rsvps")
    .select("guest_name, attending, note, invitation_id, invitations!inner(partner_one, partner_two, manage_token)")
    .eq("id", rsvpId)
    .maybeSingle();
  if (!rsvp) return;
  const inv = rsvp.invitations as unknown as { partner_one: string; partner_two: string; manage_token: string };
  const { data: subs } = await supabaseAdmin
    .from("owner_push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("invitation_id", rsvp.invitation_id);
  if (!subs?.length) return;
  const payload = JSON.stringify(ownerRsvpPayload(inv, rsvp, `/menaxho/${inv.manage_token}`));
  const vapid = { publicKey: vapidPublic, privateKey: vapidPrivate, subject: "mailto:info@ftesa-jone.com" };
  for (const sub of subs) {
    const res = await sendWebPush(sub, payload, vapid);
    if (!res.ok) {
      if (res.gone) await supabaseAdmin.from("owner_push_subscriptions").delete().eq("id", sub.id);
      else console.error("owner push failed", res.status, res.error);
    }
  }
}
