import { z } from "zod";
import { ALL_THEME_IDS, isKanagjegjiTheme, isSynetiTheme, isThemeId } from "@/lib/themes";
import { packageForTheme } from "@/lib/payment-shared";
import { savedMapsHref } from "@/lib/invitation-location";

export const adminKeySchema = z.object({ key: z.string().min(1).max(200) });
export const adminIdSchema = adminKeySchema.extend({ id: z.string().uuid() });
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(`${v}T12:00:00Z`);
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v && v <= "2100-12-31";
  }, "Data nuk është e vlefshme.");
export const adminFieldsSchema = z
  .object({
    partner_one: z.string().min(1).max(60),
    partner_two: z.string().max(60),
    event_date: date,
    event_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    venue: z.string().min(1).max(120),
    address: z.string().max(200).nullable(),
    message: z.string().max(500).nullable(),
    parents: z.string().max(120).nullable(),
    maps_url: z
      .string()
      .max(500)
      .nullable()
      .refine((v) => !v || !!savedMapsHref(v), "Linku Google Maps nuk është i vlefshëm."),
    music: z.enum(["henna", "romantic", "waltz", "celebration", "none"]).nullable(),
    theme: z.enum(ALL_THEME_IDS),
    cover_pos_x: z.number().int().min(0).max(100),
    cover_pos_y: z.number().int().min(0).max(100),
    cover_zoom: z.number().int().min(100).max(300),
    expected_guests: z.number().int().min(0).max(2000).nullable(),
    admin_note: z.string().max(2000).nullable(),
    is_test: z.boolean(),
    closed_at: z.string().datetime().nullable().optional(),
  })
  .strict();
export type AdminFields = z.infer<typeof adminFieldsSchema>;
export const commercialSchema = z
  .object({
    package: z.enum(["classic", "premium"]),
    amount: z.number().min(0).max(10000),
    customer_name: z.string().max(100).nullable(),
    customer_email: z.string().email().max(255).or(z.literal("")).nullable(),
    customer_phone: z.string().max(30).nullable(),
  })
  .strict();
export const adminEditSchema = adminIdSchema.extend({
  revision: z.number().int().min(0),
  fields: adminFieldsSchema,
  note: z.string().max(2000).default(""),
  order: commercialSchema.optional(),
  cover: z
    .object({
      base64: z.string().min(1).max(8388616).optional(),
      remove: z.boolean().default(false),
    })
    .refine((v) => (v.remove ? !v.base64 : !!v.base64), "Zgjidhni ngarkim ose heqje të fotos.")
    .optional(),
});
export const adminBulkSchema = adminKeySchema.extend({
  ids: z
    .array(z.string().uuid())
    .min(1)
    .max(100)
    .refine((ids) => new Set(ids).size === ids.length),
  note: z.string().max(2000).default(""),
});
export const adminNumberSchema = adminKeySchema.extend({
  kind: z.enum(["invitation", "order"]),
  next: z.number().int().min(1).max(999999999),
  confirmation: z.literal("CHANGE NEXT NUMBER"),
  note: z.string().max(2000).default(""),
});

export function validateAdminDesign(
  category: string,
  theme: string,
  currentPackage: string,
  explicitPackage?: string,
) {
  const valid =
    category === "kanagjegji"
      ? isKanagjegjiTheme(theme)
      : category === "syneti"
        ? isSynetiTheme(theme)
        : isThemeId(theme);
  if (!valid) throw new Error("Dizajni duhet t’i përkasë kategorisë së ftesës.");
  if (packageForTheme(theme) !== (explicitPackage ?? currentPackage))
    throw new Error("Ndryshimi i paketës kërkon konfirmim të veçantë.");
}

export function canPermanentlyDelete(
  inv: { is_test: boolean; archived_at: string | null },
  orders: { status: string; paid_at: string | null }[],
) {
  return (
    inv.is_test && !!inv.archived_at && !orders.some((o) => o.status === "paid" || !!o.paid_at)
  );
}
export function nextNumberIsSafe(next: number, reserved: number) {
  return Number.isSafeInteger(next) && next > reserved && next <= 999999999;
}

export function invitationStatus(
  inv: {
    archived_at: string | null;
    activated_at: string | null;
    closed_at: string | null;
    event_date: string;
  },
  order?: { status: string; expires_at?: string | null },
  today = new Date().toISOString().slice(0, 10),
) {
  if (inv.archived_at) return "archived";
  if (inv.closed_at) return "paused";
  if (inv.activated_at) {
    const expires = new Date(`${inv.event_date}T12:00:00Z`);
    expires.setUTCDate(expires.getUTCDate() + 30);
    return expires.toISOString().slice(0, 10) < today ? "expired" : "active";
  }
  if (
    order?.status === "pending_payment" &&
    order.expires_at &&
    order.expires_at.slice(0, 10) < today
  )
    return "expired";
  return order?.status ?? "draft";
}

export const ADMIN_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  pending_payment: "Në pritje të pagesës",
  paid: "E paguar",
  active: "Aktive",
  expired: "E skaduar",
  cancelled: "E anuluar",
  paused: "E ndërprerë",
  archived: "E arkivuar",
};
