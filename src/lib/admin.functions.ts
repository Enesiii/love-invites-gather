import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminRole } from "@/lib/admin-auth";
import {
  adminKeySchema,
  adminIdSchema,
  adminEditSchema,
  adminBulkSchema,
  adminNumberSchema,
  validateAdminDesign,
  canPermanentlyDelete,
} from "@/lib/admin-validation";
import { ALL_THEME_IDS, COVER_MAX_BYTES, sniffImageType } from "@/lib/themes";
import { packageForTheme } from "@/lib/payment-shared";

// One-time setup: the first signed-in holder of the existing admin key becomes
// the initial administrator. Later administrators must be assigned in Cloud.
export const claimInitialAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => adminKeySchema.parse(input))
  .handler(async ({ data, context }) => {
    const { verifyAdminKey } = await import("@/lib/admin.server");
    verifyAdminKey(data.key);
    const result = await context.supabase.rpc("claim_initial_admin");
    if (result.error || result.data !== true)
      throw new Error("Kjo llogari nuk ka rol administratori.");
    return { ok: true };
  });

export const getAdminWorkspace = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    adminKeySchema
      .extend({
        q: z.string().max(200).default(""),
        category: z.enum(["", "wedding", "kanagjegji", "syneti"]).default(""),
        package: z.enum(["", "classic", "premium"]).default(""),
        status: z.string().max(30).default(""),
        test: z.enum(["", "test", "real"]).default(""),
        archived: z.boolean().default(false),
        offset: z.number().int().min(0).max(1000000).default(0),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const result = await db.rpc("admin_workspace", {
      p_q: data.q,
      p_category: data.category,
      p_package: data.package,
      p_status: data.status,
      p_test: data.test,
      p_archived: data.archived,
      p_offset: data.offset,
    });
    if (result.error) throw new Error("Paneli nuk u ngarkua.");
    const summary = z
      .object({
        ids: z.array(z.string().uuid()),
        count: z.number(),
        stats: z.record(z.string(), z.number()),
      })
      .parse(result.data);
    const [invs, orders, numbering, templates, cleanup] = await Promise.all([
      db
        .from("invitations")
        .select("*")
        .in("id", summary.ids)
        .order("created_at", { ascending: false })
        .order("id"),
      db
        .from("payment_orders")
        .select(
          "id,invitation_id,order_number,package,amount,currency,status,customer_name,customer_email,customer_phone,created_at,paid_at,expires_at",
        )
        .in("invitation_id", summary.ids),
      db.rpc("admin_numbering_info"),
      db.from("admin_template_settings").select("*").order("theme"),
      db
        .from("admin_file_cleanup")
        .select("id,invitation_id,paths,error,created_at")
        .is("completed_at", null)
        .limit(50),
    ]);
    if (invs.error || orders.error || numbering.error || templates.error || cleanup.error)
      throw new Error("Paneli nuk u ngarkua.");
    const numberSchema = z.object({
      invitation_next: z.number(),
      invitation_highest: z.number(),
      invitation_reserved: z.number(),
      order_current: z.number(),
      order_next: z.number(),
      order_highest: z.number(),
      order_year: z.string(),
    });
    return {
      invitations: invs.data ?? [],
      orders: orders.data ?? [],
      count: summary.count,
      stats: summary.stats,
      numbering: numberSchema.parse(numbering.data),
      templates: templates.data ?? [],
      cleanup: cleanup.data ?? [],
    };
  });

export const getAdminInvitationDetail = createServerFn({ method: "POST" })
  .middleware([requireAdminRole])
  .inputValidator((input: unknown) => adminIdSchema.parse(input))
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const [inv, orders, guests, media] = await Promise.all([
      db.from("invitations").select("*").eq("id", data.id).single(),
      db
        .from("payment_orders")
        .select(
          "id,order_number,package,amount,status,paid_at,customer_name,customer_email,customer_phone",
        )
        .eq("invitation_id", data.id),
      db
        .from("rsvps")
        .select("id,guest_name,attending,guest_count,approval,note,created_at")
        .eq("invitation_id", data.id)
        .order("created_at", { ascending: false }),
      db
        .from("event_photos")
        .select("id,path,show_in_gallery,created_at")
        .eq("invitation_id", data.id)
        .order("created_at", { ascending: false }),
    ]);
    if (inv.error || !inv.data || orders.error || guests.error || media.error)
      throw new Error("Ftesa nuk u ngarkua.");
    const bucket = db.storage.from("event-photos");
    const cover = inv.data.cover_path
      ? await bucket.createSignedUrl(inv.data.cover_path, 1800)
      : null;
    const photos = await Promise.all(
      (media.data ?? []).map(async (p) => ({
        ...p,
        url: (await bucket.createSignedUrl(p.path, 1800)).data?.signedUrl ?? null,
        kind: /\.(mp4|webm|mov)$/i.test(p.path) ? ("video" as const) : ("image" as const),
      })),
    );
    return {
      invitation: { ...inv.data, cover_url: cover?.data?.signedUrl ?? null },
      orders: orders.data ?? [],
      guests: guests.data ?? [],
      media: photos,
      canDelete: canPermanentlyDelete(inv.data, orders.data ?? []),
    };
  });

export const saveAdminInvitation = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => adminEditSchema.parse(input))
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const { data: inv, error } = await db
      .from("invitations")
      .select("category,theme")
      .eq("id", data.id)
      .single();
    if (error || !inv) throw new Error("Ftesa nuk u gjet.");
    const { data: order, error: orderError } = await db
      .from("payment_orders")
      .select("package")
      .eq("invitation_id", data.id)
      .maybeSingle();
    if (orderError) throw new Error("Porosia nuk u ngarkua. Ndryshimet nuk u ruajtën.");
    validateAdminDesign(
      inv.category,
      data.fields.theme,
      order?.package ?? packageForTheme(inv.theme),
      data.order?.package,
    );
    if (inv.category === "wedding" && !data.fields.partner_two.trim())
      throw new Error("Shkruani të dy emrat.");
    let newPath: string | null = null;
    if (data.cover?.base64) {
      const bytes = Uint8Array.from(atob(data.cover.base64), (c) => c.charCodeAt(0));
      const type = sniffImageType(bytes);
      if (!type || bytes.byteLength > COVER_MAX_BYTES)
        throw new Error("Lejohen vetëm foto JPEG, PNG ose WebP deri në 6 MB.");
      newPath = `${data.id}/cover-${crypto.randomUUID()}.${type.split("/")[1]}`;
      const uploaded = await db.storage
        .from("event-photos")
        .upload(newPath, bytes, { contentType: type });
      if (uploaded.error) throw new Error("Fotoja nuk u ngarkua.");
    }
    const { error: saveError } = await db.rpc("admin_save_invitation", {
      p_id: data.id,
      p_revision: data.revision,
      p_fields: data.fields,
      p_note: data.note,
      ...(data.order ? { p_order: data.order } : {}),
      ...(data.cover ? { p_cover: { path: data.cover.remove ? null : newPath } } : {}),
    });
    if (saveError) {
      if (newPath) await db.storage.from("event-photos").remove([newPath]);
      throw new Error(
        saveError.message.includes("reload")
          ? "Ftesa është ndryshuar. Rifreskojeni para se të ruani."
          : "Ndryshimet nuk u ruajtën.",
      );
    }
    return { ok: true, id: data.id };
  });

export const archiveAdminInvitations = createServerFn({ method: "POST" })
  .middleware([requireAdminRole])
  .inputValidator((input: unknown) => adminBulkSchema.extend({ restore: z.boolean() }).parse(input))
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const result = await db.rpc("admin_archive_invitations", {
      p_ids: data.ids,
      p_restore: data.restore,
      p_note: data.note,
    });
    if (result.error) throw new Error("Arkivimi ose rikthimi dështoi.");
    return { count: result.data };
  });

export const deleteAdminTestInvitations = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    adminBulkSchema.extend({ confirmation: z.literal("DELETE INVITATIONS") }).parse(input),
  )
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const result = await db.rpc("admin_delete_test_invitations", {
      p_ids: data.ids,
      p_confirm: data.confirmation,
      p_note: data.note,
    });
    if (result.error)
      throw new Error(
        "Fshirja lejohet vetëm për ftesa të arkivuara pa pagesa të konfirmuara.",
      );
    return { count: result.data };
  });

export const setAdminNextNumber = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => adminNumberSchema.parse(input))
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const result = await db.rpc(
      data.kind === "order" ? "admin_set_next_order_number" : "admin_set_next_invitation_number",
      { p_next: data.next, p_confirm: data.confirmation, p_note: data.note },
    );
    if (result.error)
      throw new Error("Ky numër është i rezervuar. Zgjidhni një numër të ardhshëm të papërdorur.");
    return { ok: true };
  });

export const getAdminAudit = createServerFn({ method: "POST" })
  .middleware([requireAdminRole])
  .inputValidator((input: unknown) =>
    adminKeySchema
      .extend({
        offset: z.number().int().min(0).default(0),
        entity: z.string().max(100).default(""),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    let query = db
      .from("admin_activity_log")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id")
      .range(data.offset, data.offset + 49);
    if (data.entity) query = query.eq("entity_id", data.entity);
    const result = await query;
    if (result.error) throw new Error("Historiku nuk u ngarkua.");
    return { rows: result.data ?? [], count: result.count ?? 0 };
  });

export const setAdminTemplate = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    adminKeySchema.extend({ theme: z.enum(ALL_THEME_IDS), active: z.boolean() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const result = await db.rpc("admin_manage_template", {
      p_theme: data.theme,
      p_active: data.active,
    });
    if (result.error) throw new Error("Dizajni nuk u përditësua.");
    return { ok: true };
  });

export const retryAdminFileCleanup = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => adminKeySchema.parse(input))
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const pending = await db
      .from("admin_file_cleanup")
      .select("*")
      .is("completed_at", null)
      .limit(50);
    if (pending.error) throw new Error("Pastrimi nuk u ngarkua.");
    let completed = 0;
    for (const job of pending.data ?? []) {
      const safe = job.paths.every((path) => path.startsWith(`${job.invitation_id}/`));
      const [inv, media] = await Promise.all([
        db.from("invitations").select("id").in("cover_path", job.paths),
        db.from("event_photos").select("id").in("path", job.paths),
      ]);
      if (!safe || inv.error || media.error || inv.data?.length || media.data?.length) {
        await db
          .from("admin_file_cleanup")
          .update({ error: "Skedarë të përdorur ose pronësi e pakonfirmuar." })
          .eq("id", job.id);
        continue;
      }
      const result = await db.storage.from("event-photos").remove(job.paths);
      await db
        .from("admin_file_cleanup")
        .update(
          result.error
            ? { error: "Pastrimi i skedarëve dështoi; provoni përsëri." }
            : { completed_at: new Date().toISOString(), error: null },
        )
        .eq("id", job.id);
      if (!result.error) completed++;
    }
    return { completed };
  });

export const saveAdminGuest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    adminIdSchema
      .extend({
        guestId: z.string().uuid().optional(),
        guest_name: z.string().min(1).max(80),
        attending: z.boolean(),
        guest_count: z.number().int().min(1).max(20),
        approval: z.enum(["pending", "approved", "rejected"]),
        note: z.string().max(300).default(""),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const fields = {
      guest_name: data.guest_name,
      attending: data.attending,
      guest_count: data.attending ? data.guest_count : 0,
      approval: data.approval,
      note: data.note || null,
    };
    const result = await db.rpc("admin_manage_guest", {
      p_invitation: data.id,
      ...(data.guestId ? { p_guest: data.guestId } : {}),
      p_fields: fields,
    });
    if (result.error) throw new Error("Mysafiri nuk u ruajt.");
    return { ok: true };
  });

export const removeAdminMedia = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    adminIdSchema
      .extend({ mediaId: z.string().uuid(), confirmation: z.literal("DELETE MEDIA") })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const result = await db.rpc("admin_remove_media", {
      p_invitation: data.id,
      p_media: data.mediaId,
    });
    if (result.error) throw new Error("Skedari nuk u hoq.");
    return { ok: true };
  });

export const getAdminDeletionImpact = createServerFn({ method: "POST" })
  .middleware([requireAdminRole])
  .inputValidator((input: unknown) => adminBulkSchema.parse(input))
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const [invs, guests, media, orders, subs] = await Promise.all([
      db.from("invitations").select("id,cover_path").in("id", data.ids),
      db.from("rsvps").select("id", { count: "exact", head: true }).in("invitation_id", data.ids),
      db
        .from("event_photos")
        .select("id", { count: "exact", head: true })
        .in("invitation_id", data.ids),
      db
        .from("payment_orders")
        .select("id", { count: "exact", head: true })
        .in("invitation_id", data.ids),
      db
        .from("push_subscriptions")
        .select("id", { count: "exact", head: true })
        .in("invitation_id", data.ids),
    ]);
    if (invs.error || guests.error || media.error || orders.error || subs.error)
      throw new Error("Të dhënat e lidhura nuk u ngarkuan. Rifreskoni para fshirjes.");
    return {
      invitations: invs.data?.length ?? 0,
      guests: guests.count ?? 0,
      media: media.count ?? 0,
      covers: invs.data?.filter((i) => i.cover_path).length ?? 0,
      orders: orders.count ?? 0,
      subscriptions: subs.count ?? 0,
    };
  });
