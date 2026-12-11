import { isPublicInvitation } from "@/lib/invitation-url";
import { coupleInvitationTexts, validCoupleCount } from "@/lib/couple-invitation";
import { invitationLanguage } from "@/lib/invitation-language";
import { invitationLanguageSchema } from "@/lib/invitation-language";
import { ALL_THEME_IDS, COVER_MAX_BYTES, THEME_IDS, isKanagjegjiTheme, isSynetiTheme, sniffImageType } from "@/lib/themes";
import { KANAGJEGJI_UPLOAD_LIMITS, kanaPackageOf } from "@/lib/kanagjegji";
import { savedMapsHref } from "@/lib/invitation-location";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const createSchema = z.object({
  language: invitationLanguageSchema,
  partner_one: z.string().trim().min(1, "Shkruani emrin").max(60),
  partner_two: z.string().trim().min(1, "Shkruani emrin").max(60),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Zgjidhni datën").refine((d) => d >= new Date(Date.now() - 864e5).toISOString().slice(0, 10) && d.slice(0, 4) <= "2100", "Data e dasmës duhet të jetë në të ardhmen."),
  event_time: z.string().trim().min(1).max(10),
  venue: z.string().trim().min(1, "Shkruani vendin").max(120),
  address: z.string().trim().max(200).optional().default(""),
  message: z.string().trim().max(500).optional().default(""),
  theme: z.enum(THEME_IDS),
});

export const createInvitation = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => createSchema.parse(input))
  .handler(async ({ data }) => {
    const { assertTemplateAvailable } = await import("@/lib/admin.server");
    await assertTemplateAvailable(data.theme);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("invitations")
      .insert({
        ...data,
        address: data.address || null,
        message: data.message || null,
      })
      .select("id, manage_token")
      .single();
    if (error || !row) {
      console.error("createInvitation failed", error);
      throw new Error("Ftesa nuk u krijua. Provoni përsëri.");
    }
    return { id: row.id, token: row.manage_token };
  });

const idSchema = z.object({ id: z.string().uuid() });

export const getInvitation = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => idSchema.parse(input))
  .handler(async ({ data }) => {
    const { readPublicInvitation } = await import("@/lib/public-invitation.server");
    return readPublicInvitation(data);
  });

export const getCanonicalInvitation = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ number: z.string().regex(/^fd-\d{4}-\d{6,9}$/i) }).parse(input))
  .handler(async ({ data }) => {
    const { readPublicInvitation } = await import("@/lib/public-invitation.server");
    return readPublicInvitation(data);
  });

const rsvpSchema = z.object({
  invitation_id: z.string().uuid(),
  guest_name: z.string().trim().min(1, "Shkruani emrin tuaj").max(80),
  attending: z.boolean(),
  guest_count: z.number(),
  note: z.string().trim().max(300).optional().default(""),
  update: z.boolean().optional().default(false),
  source: z.enum(["main", "couple"]).optional().default("main"),
}).superRefine((data, ctx) => {
  if (data.source !== "main") return;
  const count = z.number().int().min(1).max(20).safeParse(data.guest_count);
  if (!count.success) for (const issue of count.error.issues) ctx.addIssue({ ...issue, path: ["guest_count"] });
});

export const getRsvpBrowserStatus = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => idSchema.extend({ source: z.enum(["main", "couple"]).optional().default("main") }).parse(input))
  .handler(async ({ data }) => {
    const browser = await import("@/lib/rsvp-browser.server");
    browser.protectRsvpRequest();
    const { db, oneTime } = await browser.requireOpenRsvpInvitation(data.id);
    // Owner setting off: unrestricted RSVPs, no browser identifier.
    if (!oneTime) return { recorded: false, oneTime: false };
    const token = browser.prepareRsvpBrowserToken(data.id, data.source);
    const hash = await browser.rsvpTokenHash(token, data.source);
    const result = await db.from("rsvps").select("id")
      .eq("invitation_id", data.id).eq("source", data.source).eq("browser_token_hash", hash).maybeSingle();
    if (result.error) throw new Error("Përgjigjja nuk u kontrollua.");
    if (result.data) browser.writeRsvpBrowserToken(data.id, token, true, data.source);
    return { recorded: !!result.data, oneTime: true };
  });

export const submitRsvp = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => rsvpSchema.parse(input))
  .handler(async ({ data }) => {
    const browser = await import("@/lib/rsvp-browser.server");
    browser.protectRsvpRequest();
    const { db: supabaseAdmin, oneTime, language } = await browser.requireOpenRsvpInvitation(data.invitation_id);
    if (data.source === "couple" && !validCoupleCount(data.guest_count)) {
      throw new Error(coupleInvitationTexts[invitationLanguage(language)].invalidCount);
    }
    const reply = {
      ...(data.source === "couple" ? { source: data.source } : {}),
      invitation_id: data.invitation_id,
      guest_name: data.guest_name,
      attending: data.attending,
      guest_count: data.attending ? data.guest_count : 0,
      note: data.note || null,
      // Përgjigjet nga ftesa presin gjithmonë aprovimin e menaxherit.
      approval: "pending",
    };
    if (!oneTime) {
      const { data: inserted, error } = await supabaseAdmin.from("rsvps").insert(reply).select("id").single();
      if (error || !inserted) {
        console.error("submitRsvp failed", error);
        throw new Error("Përgjigja nuk u ruajt. Provoni përsëri.");
      }
      try {
        const { notifyOwnerOfRsvp } = await import("@/lib/owner-push.server");
        await notifyOwnerOfRsvp(inserted.id);
      } catch (e) {
        console.error("owner RSVP notification failed", e);
      }
      return { ok: true, rsvpId: inserted.id, duplicate: false, updated: false, oneTime: false };
    }
    const token = browser.readRsvpBrowserToken(data.invitation_id, data.source);
    if (!token) throw new Error("Rihapni ftesën për të dërguar përgjigjen.");
    const hash = await browser.rsvpTokenHash(token, data.source);
    if (data.update) {
      const { data: changed, error } = await supabaseAdmin.from("rsvps").update(reply)
        .eq("invitation_id", data.invitation_id).eq("source", data.source).eq("browser_token_hash", hash).select("id");
      if (error) throw new Error("Përgjigja nuk u ruajt. Provoni përsëri.");
      const id = changed?.[0]?.id;
      if (id) return { ok: true, rsvpId: id, duplicate: false, updated: true, oneTime };
    }
    const { data: rows, error } = await supabaseAdmin
      .from("rsvps")
      .upsert({ ...reply, browser_token_hash: hash }, { onConflict: "invitation_id,browser_token_hash", ignoreDuplicates: true })
      .select("id");
    if (error) {
      console.error("submitRsvp failed", error);
      throw new Error("Përgjigja nuk u ruajt. Provoni përsëri.");
    }
    const row = rows?.[0];
    if (!row) {
      const existing = await supabaseAdmin.from("rsvps").select("id")
        .eq("invitation_id", data.invitation_id).eq("source", data.source).eq("browser_token_hash", hash).maybeSingle();
      if (existing.error || !existing.data) throw new Error("Përgjigja nuk u ruajt. Provoni përsëri.");
      browser.writeRsvpBrowserToken(data.invitation_id, token, true, data.source);
      return { ok: true, rsvpId: existing.data.id, duplicate: true, updated: false, oneTime };
    }
    browser.writeRsvpBrowserToken(data.invitation_id, token, true, data.source);
    try {
      const { notifyOwnerOfRsvp } = await import("@/lib/owner-push.server");
      await notifyOwnerOfRsvp(row.id);
    } catch (e) {
      console.error("owner RSVP notification failed", e);
    }
    return { ok: true, rsvpId: row.id, duplicate: false, updated: false, oneTime };
  });

const tokenSchema = z.object({ token: z.string().uuid() });

export const getManageData = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => tokenSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: inv } = await supabaseAdmin
      .from("invitations")
      .select("id, language, category, parents, music, maps_url, partner_one, partner_two, event_date, event_time, venue, address, message, theme, expected_guests, closed_at, activated_at, cover_path, cover_pos_x, cover_pos_y, cover_zoom, canonical_path, public_number, rsvp_one_time")
      .eq("manage_token", data.token)
      .is("archived_at", null)
      .maybeSingle();
    // Paneli i mysafirëve çkyçet vetëm pasi pagesa të konfirmohet.
    if (!inv || !inv.activated_at) return null;
    const cover_url = inv.cover_path
      ? (await supabaseAdmin.storage.from("event-photos").createSignedUrl(inv.cover_path, 3600)).data?.signedUrl ?? null
      : null;
    const { data: rsvps } = await supabaseAdmin
      .from("rsvps")
      .select("id, invitation_id, source, guest_name, attending, guest_count, note, created_at, approval")
      .eq("invitation_id", inv.id)
      .order("created_at", { ascending: false });
    const list = rsvps ?? [];
    const { data: photoRows } = await supabaseAdmin
      .from("event_photos")
      .select("id, path, created_at, show_in_gallery")
      .eq("invitation_id", inv.id)
      .order("created_at", { ascending: false });
    const photos: { id: string; url: string; kind: "image" | "video"; inGallery: boolean }[] = [];
    for (const p of photoRows ?? []) {
      const { data: s } = await supabaseAdmin.storage
        .from("event-photos")
        .createSignedUrl(p.path, 3600);
      const kind = /\.(mp4|webm|mov)$/i.test(p.path) ? "video" : "image";
      if (s?.signedUrl) photos.push({ id: p.id, url: s.signedUrl, kind, inGallery: p.show_in_gallery });
    }
    const { cover_path: _cp, ...invitation } = inv;
    return {
      invitation: { ...invitation, cover_url },
      rsvps: list,
      photos,
      attendingGuests: list.filter((r) => r.attending).reduce((s, r) => s + r.guest_count, 0),
      attendingResponses: list.filter((r) => r.attending).length,
      declined: list.filter((r) => !r.attending).length,
    };
  });

const guestSchema = z.object({
  token: z.string().uuid(),
  id: z.string().uuid().optional(),
  guest_name: z.string().trim().min(1, "Shkruani emrin").max(80),
  attending: z.boolean(),
  guest_count: z.number().int().min(1).max(20),
  note: z.string().trim().max(300).optional().default(""),
});

async function invitationIdForToken(token: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("invitations")
    .select("id")
    .eq("manage_token", token)
    .is("archived_at", null)
    .maybeSingle();
  if (!data) throw new Error("Paneli nuk u gjet.");
  return { supabaseAdmin, invitationId: data.id };
}

export const saveGuest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => guestSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    const row = {
      guest_name: data.guest_name,
      attending: data.attending,
      guest_count: data.attending ? data.guest_count : 0,
      note: data.note || null,
    };
    const { error } = data.id
      ? await supabaseAdmin
          .from("rsvps")
          .update(row)
          .eq("id", data.id)
          .eq("invitation_id", invitationId)
      : await supabaseAdmin
          .from("rsvps")
          .insert({ ...row, approval: "approved", invitation_id: invitationId });
    if (error) {
      console.error("saveGuest failed", error);
      throw new Error("Mysafiri nuk u ruajt.");
    }
    return { ok: true };
  });

export const deleteGuest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ token: z.string().uuid(), id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    const { error } = await supabaseAdmin
      .from("rsvps")
      .delete()
      .eq("id", data.id)
      .eq("invitation_id", invitationId);
    if (error) throw new Error("Mysafiri nuk u hoq.");
    return { ok: true };
  });

export const setApproval = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string().uuid(),
        id: z.string().uuid(),
        approval: z.enum(["pending", "approved", "rejected"]),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    const { error } = await supabaseAdmin
      .from("rsvps")
      .update({ approval: data.approval })
      .eq("id", data.id)
      .eq("invitation_id", invitationId);
    if (error) throw new Error("Statusi nuk u ndryshua.");
    return { ok: true };
  });

export const setExpectedGuests = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string().uuid(),
        expected_guests: z.number().int().min(0).max(2000),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    const { error } = await supabaseAdmin
      .from("invitations")
      .update({ expected_guests: data.expected_guests })
      .eq("id", invitationId);
    if (error) {
      console.error("setExpectedGuests failed", error);
      throw new Error("Numri nuk u ruajt.");
    }
    return { ok: true };
  });

export const setInvitationClosed = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ token: z.string().uuid(), closed: z.boolean() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    const { error } = await supabaseAdmin
      .from("invitations")
      .update({ closed_at: data.closed ? new Date().toISOString() : null })
      .eq("id", invitationId);
    if (error) {
      console.error("setInvitationClosed failed", error);
      throw new Error("Statusi i ftesës nuk u ndryshua.");
    }
    return { ok: true };
  });

export const setRsvpOneTime = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ token: z.string().uuid(), enabled: z.boolean() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    const { error } = await supabaseAdmin.from("invitations")
      .update({ rsvp_one_time: data.enabled }).eq("id", invitationId);
    if (error) throw new Error("Cilësimi nuk u ruajt.");
    return { ok: true };
  });

const updateSchema = createSchema.omit({ language: true }).extend({
  token: z.string().uuid(),
  partner_two: z.string().trim().max(60).optional().default(""),
  theme: z.enum(ALL_THEME_IDS),
  parents: z.string().trim().max(120).optional(),
  maps_url: z.string().trim().max(500).optional(),
  music: z.enum(["henna", "romantic", "waltz", "celebration", "none"]).optional(),
});

export const updateInvitation = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => updateSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    const { data: current } = await supabaseAdmin
      .from("invitations")
      .select("category, theme")
      .eq("id", invitationId)
      .single();
    const { token: _t, parents, maps_url, music, ...rest } = data;
    if (current?.category === "kanagjegji") {
      // Dizajni mbetet brenda Kanagjegjit dhe brenda paketës së paguar.
      if (!isKanagjegjiTheme(rest.theme) || kanaPackageOf(rest.theme) !== kanaPackageOf(current.theme)) {
        throw new Error("Zgjidhni një dizajn Kanagjegji të së njëjtës paketë.");
      }
      if (maps_url && !savedMapsHref(maps_url)) throw new Error("Linku i Google Maps nuk është i vlefshëm.");
      const { error } = await supabaseAdmin
        .from("invitations")
        .update({
          ...rest,
          partner_two: "",
          address: rest.address || null,
          message: rest.message || null,
          ...(parents !== undefined ? { parents: parents || null } : {}),
          ...(maps_url !== undefined ? { maps_url: maps_url ? savedMapsHref(maps_url) : null } : {}),
          ...(music !== undefined ? { music } : {}),
        })
        .eq("id", invitationId);
      if (error) throw new Error("Ngjarja nuk u përditësua.");
      return { ok: true };
    }
    if (current?.category === "syneti") {
      // Dizajni mbetet brenda Synetit.
      if (!isSynetiTheme(rest.theme)) {
        throw new Error("Zgjidhni një dizajn Syneti.");
      }
      if (maps_url && !savedMapsHref(maps_url)) throw new Error("Linku i Google Maps nuk është i vlefshëm.");
      const { error } = await supabaseAdmin
        .from("invitations")
        .update({
          ...rest,
          partner_two: "",
          address: rest.address || null,
          message: rest.message || null,
          ...(parents !== undefined ? { parents: parents || null } : {}),
          ...(maps_url !== undefined ? { maps_url: maps_url ? savedMapsHref(maps_url) : null } : {}),
          ...(music !== undefined ? { music } : {}),
        })
        .eq("id", invitationId);
      if (error) throw new Error("Ngjarja nuk u përditësua.");
      return { ok: true };
    }
    // Dasma: rregullat e mëparshme pa ndryshim.
    if (!rest.partner_two) throw new Error("Shkruani emrin");
    if (!(THEME_IDS as readonly string[]).includes(rest.theme)) throw new Error("Stili nuk është i vlefshëm.");
    const { error } = await supabaseAdmin
      .from("invitations")
      .update({ ...rest, address: rest.address || null, message: rest.message || null })
      .eq("id", invitationId);
    if (error) throw new Error("Ngjarja nuk u përditësua.");
    return { ok: true };
  });

const MAX_PHOTO = 6 * 1024 * 1024;
export const uploadPhoto = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string().uuid(),
        type: z.enum(["image/jpeg", "image/png", "image/webp"]),
        base64: z.string().min(10).max(Math.ceil((MAX_PHOTO * 4) / 3) + 8),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    const bin = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    if (sniffImageType(bin) !== data.type) throw new Error("Lejohen vetëm foto JPEG, PNG ose WebP.");
    const ext = data.type.split("/")[1];
    const path = `${invitationId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabaseAdmin.storage
      .from("event-photos")
      .upload(path, bin, { contentType: data.type });
    if (error) throw new Error("Fotoja nuk u ngarkua.");
    await supabaseAdmin.from("event_photos").insert({ invitation_id: invitationId, path });
    return { ok: true };
  });

const MAX_GUEST_FILE = 6 * 1024 * 1024;
const GUEST_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
} as const;
export const uploadGuestMedia = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        invitation_id: z.string().uuid(),
        type: z.enum(Object.keys(GUEST_TYPES) as [keyof typeof GUEST_TYPES, ...(keyof typeof GUEST_TYPES)[]]),
        base64: z.string().min(10).max(Math.ceil((MAX_GUEST_FILE * 4) / 3) + 8),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: inv } = await supabaseAdmin
      .from("invitations")
      .select("id, closed_at, activated_at, category")
      .eq("id", data.invitation_id)
      .is("archived_at", null)
      .maybeSingle();
    if (!inv || !inv.activated_at) throw new Error("Ftesa nuk u gjet.");
    if (inv.closed_at) throw new Error("Kjo ftesë ka përfunduar.");
    if (inv.category === "kanagjegji" || inv.category === "syneti") {
      const { data: existing } = await supabaseAdmin.from("event_photos").select("path").eq("invitation_id", inv.id);
      const videos = (existing ?? []).filter((r) => /\.(mp4|webm|mov)$/i.test(r.path)).length;
      const photos = (existing ?? []).length - videos;
      const isVideo = data.type.startsWith("video/");
      if (isVideo && videos >= KANAGJEGJI_UPLOAD_LIMITS.videos) throw new Error("KANA_VIDEO_LIMIT");
      if (!isVideo && photos >= KANAGJEGJI_UPLOAD_LIMITS.photos) throw new Error("KANA_PHOTO_LIMIT");
    }
    const { count } = await supabaseAdmin
      .from("event_photos")
      .select("id", { count: "exact", head: true })
      .eq("invitation_id", inv.id);
    if ((count ?? 0) >= 500) throw new Error("Albumi është plot.");
    const bin = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    const path = `${inv.id}/${crypto.randomUUID()}.${GUEST_TYPES[data.type]}`;
    const { error } = await supabaseAdmin.storage
      .from("event-photos")
      .upload(path, bin, { contentType: data.type });
    if (error) throw new Error("Skedari nuk u ngarkua.");
    await supabaseAdmin.from("event_photos").insert({ invitation_id: inv.id, path });
    return { ok: true };
  });

export const deletePhoto = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ token: z.string().uuid(), id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    const { data: row } = await supabaseAdmin
      .from("event_photos")
      .select("path")
      .eq("id", data.id)
      .eq("invitation_id", invitationId)
      .maybeSingle();
    if (!row) throw new Error("Fotoja nuk u gjet.");
    await supabaseAdmin.storage.from("event-photos").remove([row.path]);
    await supabaseAdmin.from("event_photos").delete().eq("id", data.id);
    return { ok: true };
  });

const positionSchema = {
  pos_x: z.number().int().min(0).max(100),
  pos_y: z.number().int().min(0).max(100),
  zoom: z.number().int().min(100).max(300),
};

// Fotoja kryesore e çiftit (dizajnet Premium). Autorizimi: tokeni privat i panelit.
export const uploadCover = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string().uuid(),
        base64: z.string().min(10).max(Math.ceil((COVER_MAX_BYTES * 4) / 3) + 8),
        ...positionSchema,
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    let bin: Uint8Array;
    try {
      bin = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    } catch {
      throw new Error("Skedari nuk është i vlefshëm.");
    }
    if (bin.byteLength > COVER_MAX_BYTES) throw new Error("Fotoja është më e madhe se 6 MB.");
    const type = sniffImageType(bin);
    if (!type) throw new Error("Lejohen vetëm foto JPEG, PNG ose WebP.");
    const { data: current } = await supabaseAdmin
      .from("invitations")
      .select("cover_path")
      .eq("id", invitationId)
      .single();
    const path = `${invitationId}/cover-${crypto.randomUUID()}.${type.split("/")[1]}`;
    const { error } = await supabaseAdmin.storage.from("event-photos").upload(path, bin, { contentType: type });
    if (error) {
      console.error("uploadCover failed", error);
      throw new Error("Fotoja nuk u ngarkua. Provoni përsëri.");
    }
    await supabaseAdmin
      .from("invitations")
      .update({ cover_path: path, cover_pos_x: data.pos_x, cover_pos_y: data.pos_y, cover_zoom: data.zoom })
      .eq("id", invitationId);
    if (current?.cover_path) await supabaseAdmin.storage.from("event-photos").remove([current.cover_path]);
    return { ok: true };
  });

export const setCoverPosition = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: z.string().uuid(), ...positionSchema }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    const { error } = await supabaseAdmin
      .from("invitations")
      .update({ cover_pos_x: data.pos_x, cover_pos_y: data.pos_y, cover_zoom: data.zoom })
      .eq("id", invitationId);
    if (error) throw new Error("Pozicioni nuk u ruajt.");
    return { ok: true };
  });

export const removeCover = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => tokenSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    const { data: current } = await supabaseAdmin.from("invitations").select("cover_path").eq("id", invitationId).single();
    await supabaseAdmin.from("invitations").update({ cover_path: null }).eq("id", invitationId);
    if (current?.cover_path) await supabaseAdmin.storage.from("event-photos").remove([current.cover_path]);
    return { ok: true };
  });

// Çifti zgjedh cilat foto shfaqen në galerinë publike të ftesës (parazgjedhja: asnjë).
export const setPhotoInGallery = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ token: z.string().uuid(), id: z.string().uuid(), show: z.boolean() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, invitationId } = await invitationIdForToken(data.token);
    const { error } = await supabaseAdmin
      .from("event_photos")
      .update({ show_in_gallery: data.show })
      .eq("id", data.id)
      .eq("invitation_id", invitationId);
    if (error) throw new Error("Galeria nuk u përditësua.");
    return { ok: true };
  });
