import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { adminKeySchema } from "@/lib/admin-validation";
import {
  HOMEPAGE_TUTORIAL_BUCKET,
  HOMEPAGE_TUTORIAL_IMAGE_MAX,
  homepageTutorialContentSchema,
} from "@/lib/homepage-tutorial";
import { sniffImageType } from "@/lib/themes";

const tutorialRowSchema = z.object({
  enabled: z.boolean(),
  content: homepageTutorialContentSchema,
  updated_at: z.string(),
});

export const getHomepageTutorial = createServerFn({ method: "GET" }).handler(async () => {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const db = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const result = await db
    .from("homepage_tutorial_sections")
    .select("enabled,content,updated_at")
    .eq("id", true)
    .maybeSingle();
  if (result.error || !result.data) return null;
  const parsed = tutorialRowSchema.safeParse(result.data);
  if (!parsed.success) return null;
  const row = parsed.data;
  const { signHomepageTutorialImages } = await import("@/lib/homepage-tutorial.server");
  // Public content is read through RLS above; service access only signs its allowlisted image paths.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return {
    enabled: row.enabled,
    content: row.content,
    updated_at: row.updated_at,
    imageUrls: await signHomepageTutorialImages(supabaseAdmin, row.content),
  };
});

export const getAdminHomepageTutorial = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => adminKeySchema.parse(input))
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const result = await db
      .from("homepage_tutorial_sections")
      .select("enabled,content,updated_at")
      .eq("id", true)
      .single();
    if (result.error || !result.data) throw new Error("Seksioni nuk u ngarkua.");
    const row = tutorialRowSchema.parse(result.data);
    const { signHomepageTutorialImages } = await import("@/lib/homepage-tutorial.server");
    return {
      enabled: row.enabled,
      content: row.content,
      updated_at: row.updated_at,
      imageUrls: await signHomepageTutorialImages(db, row.content),
    };
  });

export const saveAdminHomepageTutorial = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    adminKeySchema
      .extend({ enabled: z.boolean(), content: homepageTutorialContentSchema })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const previous = await db
      .from("homepage_tutorial_sections")
      .select("content")
      .eq("id", true)
      .single();
    if (previous.error || !previous.data) throw new Error("Seksioni nuk u gjet.");
    const updated = await db
      .from("homepage_tutorial_sections")
      .update({ enabled: data.enabled, content: data.content, updated_at: new Date().toISOString() })
      .eq("id", true)
      .select("enabled,content,updated_at")
      .single();
    if (updated.error || !updated.data) throw new Error("Ndryshimet nuk u ruajtën.");

    const oldContent = homepageTutorialContentSchema.safeParse(previous.data.content);
    if (oldContent.success) {
      const retained = new Set(data.content.steps.flatMap((step) => (step.imagePath ? [step.imagePath] : [])));
      const removed = oldContent.data.steps
        .map((step) => step.imagePath)
        .filter((path): path is string => !!path && !retained.has(path));
      if (removed.length) await db.storage.from(HOMEPAGE_TUTORIAL_BUCKET).remove(removed);
    }
    await db.from("admin_activity_log").insert({
      actor: "admin",
      action: "update",
      entity_type: "homepage_tutorial",
      entity_id: "homepage",
      after_values: { enabled: data.enabled, steps: data.content.steps.length },
    });

    const row = tutorialRowSchema.parse(updated.data);
    const { signHomepageTutorialImages } = await import("@/lib/homepage-tutorial.server");
    return {
      enabled: row.enabled,
      content: row.content,
      updated_at: row.updated_at,
      imageUrls: await signHomepageTutorialImages(db, row.content),
    };
  });

export const uploadAdminHomepageTutorialImage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    adminKeySchema.extend({ base64: z.string().min(4).max(9_000_000) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { authorizedAdmin } = await import("@/lib/admin.server");
    const db = await authorizedAdmin(data.key);
    const bytes = Uint8Array.from(atob(data.base64), (character) => character.charCodeAt(0));
    const type = sniffImageType(bytes);
    if (!type || bytes.byteLength > HOMEPAGE_TUTORIAL_IMAGE_MAX) {
      throw new Error("Lejohen vetëm foto JPEG, PNG ose WebP deri në 6 MB.");
    }
    const extension = type === "image/jpeg" ? "jpeg" : type.split("/")[1];
    const path = `steps/${crypto.randomUUID()}.${extension}`;
    const uploaded = await db.storage.from(HOMEPAGE_TUTORIAL_BUCKET).upload(path, bytes, {
      contentType: type,
      upsert: false,
    });
    if (uploaded.error) throw new Error("Fotoja nuk u ngarkua.");
    const signed = await db.storage.from(HOMEPAGE_TUTORIAL_BUCKET).createSignedUrl(path, 3600);
    if (signed.error || !signed.data?.signedUrl) {
      await db.storage.from(HOMEPAGE_TUTORIAL_BUCKET).remove([path]);
      throw new Error("Parapamja e fotos nuk u krijua.");
    }
    return { path, url: signed.data.signedUrl };
  });
