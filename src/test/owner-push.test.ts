import { describe, expect, it } from "vitest";
import { ownerRsvpPayload } from "@/lib/owner-push.server";
const names = { partner_one: "Shpend", partner_two: "Çliresa" };
describe("owner RSVP notification", () => {
  it("shows attending answer and message", () => {
    const p = ownerRsvpPayload(names, { guest_name: "Enes Smaili", attending: true, note: "Ju trashëgofshi!" }, "/m");
    expect(p.title).toBe("RSVP e re – Shpend & Çliresa");
    expect(p.body).toBe("Mysafiri: Enes Smaili\nPërgjigja: Do të vij\nMesazhi: “Ju trashëgofshi!”");
  });
  it("shows decline and omits empty message", () => {
    const p = ownerRsvpPayload(names, { guest_name: "Ana", attending: false, note: "  " }, "/m");
    expect(p.body).toBe("Mysafiri: Ana\nPërgjigja: Nuk mund të vij");
  });
});
