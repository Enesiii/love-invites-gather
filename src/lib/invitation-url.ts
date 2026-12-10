// Client-safe URL rules. Stored canonical paths remain authoritative.
export const INVITATION_ORIGIN = "https://ftesa-jone.com";
export const PUBLIC_INVITATION_ROUTE = "/ftesa/$category/$names/$date/$number" as const;
export const PUBLIC_NUMBER_PATTERN = /^fd-\d{4}-\d{6,9}$/;
const transliteration: Record<string, string> = {
  љ: "lj", њ: "nj", џ: "dz", ђ: "dj", ж: "z", ћ: "c", ч: "c", ш: "s", ј: "j", ц: "c",
  ю: "yu", я: "ya", щ: "sch", х: "h", ъ: "", ь: "", ß: "ss", æ: "ae", œ: "oe", þ: "th",
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", з: "z", и: "i", к: "k", л: "l", м: "m",
  н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", ы: "y", э: "e",
  đ: "d", ð: "d", ł: "l", ø: "o", ı: "i", ŋ: "n",
};
export function invitationSlug(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/./gu, c => transliteration[c] ?? c)
    .replace(/[^a-z0-9\s-]/g, "").replace(/[\s-]+/g, "-").replace(/^-+|-+$/g, "") || "ftesa";
}
export function buildInvitationPath(inv: { category: string; partner_one: string; partner_two: string; event_date: string; public_number: string }): string {
  const category = inv.category === "wedding" ? "dasme" : inv.category;
  if (!["dasme", "kanagjegji", "syneti"].includes(category) || !PUBLIC_NUMBER_PATTERN.test(inv.public_number.toLowerCase()) || !/^\d{4}-\d{2}-\d{2}$/.test(inv.event_date)) throw new Error("Invalid invitation URL data");
  const names = invitationSlug(inv.category === "wedding" ? `${inv.partner_one} dhe ${inv.partner_two}` : inv.partner_one);
  return `/ftesa/${category}/${names}/${inv.event_date}/${inv.public_number.toLowerCase()}`;
}
export function invitationUrl(path: string): string {
  if (!publicInvitationParams(path)) throw new Error("Invalid canonical invitation path");
  return `${INVITATION_ORIGIN}${path}`;
}
export function publicInvitationParams(path: string | null) {
  if (!path) return null;
  const match = /^\/ftesa\/(dasme|kanagjegji|syneti)\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(\d{4}-\d{2}-\d{2})\/(fd-\d{4}-\d{6,9})$/.exec(path);
  if (!match?.[1] || !match[2] || !match[3] || !match[4]) return null;
  return { category: match[1], names: match[2], date: match[3], number: match[4] };
}
export function isPublicInvitation(inv: { activated_at: string | null; archived_at: string | null; closed_at: string | null; event_date: string }, orderStatus: string | null, today = new Date().toISOString().slice(0, 10)): boolean {
  const lastDay = new Date(`${inv.event_date}T00:00:00Z`);
  lastDay.setUTCDate(lastDay.getUTCDate() + 30);
  return !!inv.activated_at && !inv.archived_at && !inv.closed_at && (orderStatus === null || orderStatus === "paid") && Number.isFinite(lastDay.getTime()) && lastDay.toISOString().slice(0, 10) >= today;
}
