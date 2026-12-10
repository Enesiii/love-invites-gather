import { describe, expect, it } from "vitest";
import QRCode from "qrcode";
import { buildInvitationPath, invitationSlug, invitationUrl, isPublicInvitation, publicInvitationParams } from "@/lib/invitation-url";
import { buildIcs, googleCalendarUrl } from "@/lib/calendar";

const inv = { category: "wedding", partner_one: "Ardit", partner_two: "Ela", event_date: "2026-06-15", public_number: "FD-2026-000014" };
const path = "/ftesa/dasme/ardit-dhe-ela/2026-06-15/fd-2026-000014";
describe("professional invitation URL rules", () => {
  it("uses the exact wedding path and primary domain", () => {
    expect(buildInvitationPath(inv)).toBe(path);
    expect(invitationUrl(path)).toBe(`https://ftesa-jone.com${path}`);
  });
  it("uses only the host name for Kanagjegji", () => {
    expect(buildInvitationPath({ ...inv, category: "kanagjegji", partner_one: "Era", public_number: "FD-2026-000015" })).toBe("/ftesa/kanagjegji/era/2026-06-15/fd-2026-000015");
  });
  it("keeps Syneti in its own category", () => {
    expect(buildInvitationPath({ ...inv, category: "syneti", partner_one: "Dion" })).toBe("/ftesa/syneti/dion/2026-06-15/fd-2026-000014");
  });
  it.each([
    ["Ëndrra & Çlirim", "endrra-clirim"], ["İpek Şule Gökçe Çağrı", "ipek-sule-gokce-cagri"],
    ["Đorđe Željko Čedomir Ćosić Šešić", "dorde-zeljko-cedomir-cosic-sesic"],
    ["Ђорђе Љиљана Његош", "djordje-ljiljana-njegos"], ["Straße Łódź Ægir Œuvre", "strasse-lodz-aegir-oeuvre"],
    ["  Ana---  Maria ! 🥂", "ana-maria"], ["💍", "ftesa"],
  ])("normalizes multilingual names %s", (input, output) => expect(invitationSlug(input)).toBe(output));
  it("distinguishes identical names and dates using the existing invitation number", () => {
    expect(buildInvitationPath({ ...inv, public_number: "FD-2026-000015" })).not.toBe(path);
  });
  it("preserves the identifier when names change", () => {
    expect(buildInvitationPath({ ...inv, partner_one: "Ardian" })).toBe("/ftesa/dasme/ardian-dhe-ela/2026-06-15/fd-2026-000014");
  });
  it("preserves the identifier and creation year when the event date changes", () => {
    expect(buildInvitationPath({ ...inv, event_date: "2027-08-12" })).toBe("/ftesa/dasme/ardit-dhe-ela/2027-08-12/fd-2026-000014");
  });
  it("parses all canonical route parameters without using the UUID or order number", () => {
    expect(publicInvitationParams(path)).toEqual({ category: "dasme", names: "ardit-dhe-ela", date: "2026-06-15", number: "fd-2026-000014" });
    expect(publicInvitationParams("/ftesa/not-a-uuid")).toBeNull();
    expect(publicInvitationParams(path.replace("dasme", "unknown"))).toBeNull();
  });
  it("rejects invalid category and identifier inputs", () => {
    expect(() => buildInvitationPath({ ...inv, category: "unknown" })).toThrow();
    expect(() => buildInvitationPath({ ...inv, public_number: "14" })).toThrow();
    expect(() => invitationUrl("https://evil.test/")).toThrow();
  });
  it("generates a QR image from the canonical sharing URL", async () => {
    expect(await QRCode.toDataURL(invitationUrl(path))).toMatch(/^data:image\/png;base64,/);
  });
  it("retains the canonical URL in WhatsApp sharing text", () => {
    const whatsapp = new URL(`https://wa.me/?text=${encodeURIComponent(`Ju ftojmë ${invitationUrl(path)}`)}`);
    expect(whatsapp.searchParams.get("text")).toBe(`Ju ftojmë https://ftesa-jone.com${path}`);
  });
  it("includes the canonical URL in both calendar formats", () => {
    const event = { partnerOne: inv.partner_one, partnerTwo: inv.partner_two, date: inv.event_date, time: "17:00", venue: "Venue", address: null, invitationUrl: invitationUrl(path) };
    expect(new URL(googleCalendarUrl(event)).searchParams.get("details")).toContain(invitationUrl(path));
    expect(buildIcs(event).replace(/\r\n /g, "")).toContain(`URL:${invitationUrl(path)}`);
  });
});
describe("public invitation access restrictions", () => {
  const active = { activated_at: "2026-01-01T00:00:00Z", archived_at: null, closed_at: null, event_date: "2026-06-15" };
  it("allows paid active invitations and preserves previously activated legacy invitations", () => {
    expect(isPublicInvitation(active, "paid", "2026-06-01")).toBe(true);
    expect(isPublicInvitation(active, null, "2026-06-01")).toBe(true);
  });
  it("blocks unpaid and draft invitations", () => expect(isPublicInvitation({ ...active, activated_at: null }, "paid", "2026-06-01")).toBe(false));
  it.each(["pending_payment", "cancelled", "expired"])("blocks %s orders even if activation is stale", status => expect(isPublicInvitation(active, status, "2026-06-01")).toBe(false));
  it("blocks paused invitations", () => expect(isPublicInvitation({ ...active, closed_at: "2026-06-01T00:00:00Z" }, "paid", "2026-06-01")).toBe(false));
  it("blocks archived invitations", () => expect(isPublicInvitation({ ...active, archived_at: "2026-06-01T00:00:00Z" }, "paid", "2026-06-01")).toBe(false));
  it("keeps the existing 30-day active period and blocks expired invitations", () => {
    expect(isPublicInvitation(active, "paid", "2026-07-15")).toBe(true);
    expect(isPublicInvitation(active, "paid", "2026-07-16")).toBe(false);
  });
});
