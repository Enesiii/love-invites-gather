import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const base = z.object({ token: z.string().uuid(), endpoint: z.string().url().max(1000) });

async function invitationIdForToken(token: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("invitations").select("id").eq("manage_token", token).is("archived_at", null).maybeSingle();
  if (!data) throw new Error("Ftesa nuk u gjet.");
  return { supabaseAdmin, id: data.id };
}

export const saveOwnerPush = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => base.extend({ p256dh: z.string().min(10).max(300), auth: z.string().min(5).max(300) }).parse(i))
  .handler(async ({ data }) => {
    const { supabaseAdmin, id } = await invitationIdForToken(data.token);
    const { error } = await supabaseAdmin.from("owner_push_subscriptions").upsert(
      { invitation_id: id, endpoint: data.endpoint, p256dh: data.p256dh, auth: data.auth },
      { onConflict: "invitation_id,endpoint" },
    );
    if (error) throw new Error("Njoftimet nuk u aktivizuan.");
    return { ok: true };
  });

export const removeOwnerPush = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => base.parse(i))
  .handler(async ({ data }) => {
    const { supabaseAdmin, id } = await invitationIdForToken(data.token);
    await supabaseAdmin.from("owner_push_subscriptions").delete().eq("invitation_id", id).eq("endpoint", data.endpoint);
    return { ok: true };
  });

export const isOwnerPushOn = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => base.parse(i))
  .handler(async ({ data }) => {
    const { supabaseAdmin, id } = await invitationIdForToken(data.token);
    const { count } = await supabaseAdmin.from("owner_push_subscriptions")
      .select("id", { count: "exact", head: true }).eq("invitation_id", id).eq("endpoint", data.endpoint);
    return { on: (count ?? 0) > 0 };
  });
