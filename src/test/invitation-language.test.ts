import { beforeEach, describe, expect, it, vi } from "vitest";
import { invitationLanguage, invitationLanguageSchema } from "@/lib/invitation-language";

const db = vi.hoisted(() => ({ from: vi.fn(), insert: vi.fn(), upsert: vi.fn(), update: vi.fn(), select: vi.fn(), eq: vi.fn(), is: vi.fn(), single: vi.fn(), maybeSingle: vi.fn() }));
vi.mock("@/lib/rsvp-browser.server", () => ({
  protectRsvpRequest: vi.fn(), requireOpenRsvpInvitation: async () => ({ db, oneTime: true }),
  readRsvpBrowserToken: () => "a".repeat(64), rsvpTokenHash: async () => "b".repeat(64),
  writeRsvpBrowserToken: vi.fn(),
}));
vi.mock("@/lib/owner-push.server", () => ({ notifyOwnerOfRsvp: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain = {
      middleware: () => chain,
      handler: (handler: () => unknown) => handler,
      inputValidator: (validate: (input: unknown) => unknown) => ({ handler: (handler: (args: { data: unknown }) => unknown) => (args: { data: unknown }) => handler({ data: validate(args.data) }) }),
    };
    return chain;
  },
}));
vi.mock("@/lib/admin-auth", () => ({ requireAdminRole: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
vi.mock("@/lib/admin.server", () => ({ assertTemplateAvailable: async () => {} }));
vi.mock("@/lib/kanagjegji.server", () => ({ readKanaPackages: async () => [] }));
vi.mock("@/lib/syneti.server", () => ({ readSynetiPackages: async () => [] }));
import { createInvitation, submitRsvp, updateInvitation } from "@/lib/invitations.functions";
import { createKanagjegjiInvitation } from "@/lib/kanagjegji.functions";
import { createSynetiInvitation } from "@/lib/syneti.functions";

const token = "00000000-0000-4000-8000-000000000001";
const shared = { event_date: "2099-02-19", event_time: "17:00", venue: "Custom venue", address: "Custom address", message: "My unchanged personal message" };

describe("saved invitation language rules", () => {
 beforeEach(() => {
  vi.clearAllMocks();
  for (const fn of [db.from, db.insert, db.update, db.select, db.eq, db.is]) fn.mockReturnValue(db);
  db.single.mockResolvedValue({ data: { id: token, manage_token: token, category: "wedding", theme: "rose" }, error: null });
  db.maybeSingle.mockResolvedValue({ data: { id: token }, error: null });
  db.upsert.mockReturnValue({ select: async () => ({ data: [{ id: token }], error: null }) });
 });
 it.each(["sq", "sr", "tr", "en"] as const)("persists selected %s language in every category and preserves custom content", async language => {
  await createInvitation({ data: { ...shared, language, partner_one: "Ana", partner_two: "Mark", theme: "rose" } });
  expect(db.insert).toHaveBeenLastCalledWith(expect.objectContaining({ language, ...shared }));
  await createKanagjegjiInvitation({ data: { ...shared, language, bride: "Ana", theme: "k-traditional", maps_url: "https://www.google.com/maps?q=Prizren", music: "henna" } });
  expect(db.insert).toHaveBeenLastCalledWith(expect.objectContaining({ language, ...shared, partner_one: "Ana" }));
  await createSynetiInvitation({ data: { ...shared, language, boy: "Mark", theme: "s-royal", maps_url: "https://www.google.com/maps?q=Prizren", music: "celebration" } });
  expect(db.insert).toHaveBeenLastCalledWith(expect.objectContaining({ language, ...shared, partner_one: "Mark" }));
 });
 it("keeps legacy invitations Albanian without requiring record updates", () => {
  expect(invitationLanguage(null)).toBe("sq");
  expect(invitationLanguage(undefined)).toBe("sq");
  expect(invitationLanguageSchema.parse(undefined)).toBe("sq");
 });
 it("accepts only the four supported language codes", () => {
  expect(invitationLanguageSchema.safeParse("de").success).toBe(false);
  expect(invitationLanguageSchema.safeParse("sr-Cyrl").success).toBe(false);
 });
 it("keeps the saved primary language independent of visitor preferences", () => {
  const saved = { language: "sr" };
  for (const visitorLanguage of ["sq", "en", "tr"]) {
   localStorage.setItem("ftesa-lang", visitorLanguage);
   expect(invitationLanguage(saved.language)).toBe("sr");
  }
 });
 it("editing invitation details never writes a language default over the saved primary language", async () => {
  await updateInvitation({ data: { ...shared, token, partner_one: "Ana", partner_two: "Mark", theme: "rose" } });
  expect(db.update).toHaveBeenCalledWith(expect.objectContaining(shared));
  const payload: unknown = db.update.mock.calls[0]?.[0];
  expect(payload).toBeDefined();
  expect(payload).not.toHaveProperty("language");
 });
 it.each(["sq", "sr", "tr", "en"] as const)("keeps RSVP submission unchanged for a %s invitation", async language => {
  db.maybeSingle.mockResolvedValue({ data: { id: token, language, activated_at: "2026-12-04T08:00:00Z", closed_at: null, archived_at: null, event_date: "2099-02-19", status: "paid" }, error: null });
  await expect(submitRsvp({ data: { invitation_id: token, guest_name: "Custom guest", attending: true, guest_count: 3, note: "Custom note" } })).resolves.toEqual({ ok: true, rsvpId: token, rsvpProof: expect.any(String), duplicate: false, updated: false, oneTime: true });
  expect(db.upsert).toHaveBeenCalledWith({ invitation_id: token, browser_token_hash: "b".repeat(64), guest_name: "Custom guest", attending: true, guest_count: 3, note: "Custom note", approval: "pending" }, { onConflict: "invitation_id,browser_token_hash", ignoreDuplicates: true });
  expect(db.update).not.toHaveBeenCalled();
 });
});
