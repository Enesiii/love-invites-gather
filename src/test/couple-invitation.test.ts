import { beforeEach, describe, expect, it, vi } from "vitest";
import { coupleInvitationUrl, rsvpSourceLabel } from "@/lib/couple-invitation";
import { invitationUrl } from "@/lib/invitation-url";

const mocks = vi.hoisted(() => ({ from: vi.fn(), eq: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  inputValidator: (validate: (input: unknown) => unknown) => ({
    handler: (handler: (input: { data: unknown }) => unknown) => (input: { data: unknown }) => handler({ data: validate(input.data) }),
  }),
}) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
import { getManageData } from "@/lib/invitations.functions";

const id = "00000000-0000-4000-8000-000000000001";
const path = "/ftesa/dasme/enes-dhe-selma/2099-06-15/fd-2026-000001";
const replies = [
  { id: "main-reply", invitation_id: id, source: "main", guest_name: "Main Guest", attending: true, guest_count: 7, approval: "approved" },
  { id: "couple-reply", invitation_id: id, source: "couple", guest_name: "Couple Guest", attending: true, guest_count: 2, approval: "approved" },
  { id: "decline", invitation_id: id, source: "couple", guest_name: "Declined", attending: false, guest_count: 0, approval: "pending" },
];
beforeEach(() => {
  vi.clearAllMocks();
  mocks.from.mockImplementation((table: string) => {
    const query = {
      select: () => query,
      eq: (key: string, value: string) => { mocks.eq(table, key, value); return query; },
      is: () => query,
      maybeSingle: async () => ({ data: { id, activated_at: "2026-12-01", cover_path: null, canonical_path: path }, error: null }),
      order: async () => ({ data: table === "rsvps" ? replies : [], error: null }),
    };
    return query;
  });
});

describe("couple URL and one existing owner guest list", () => {
  it("keeps the original URL unchanged and gives the same invitation a separate couple URL", () => {
    expect(invitationUrl(path)).toBe(`https://ftesa-jone.com${path}`);
    expect(coupleInvitationUrl(path)).toBe(`https://ftesa-jone.com${path}?couple=1`);
    expect(coupleInvitationUrl(path)).not.toBe(invitationUrl(path));
    expect(new URL(coupleInvitationUrl(path)).pathname).toBe(new URL(invitationUrl(path)).pathname);
  });
  it("returns both RSVP sources in the original guest list and counts confirmed people together", async () => {
    const data = await getManageData({ data: { token: id } });
    expect(mocks.eq).toHaveBeenCalledWith("rsvps", "invitation_id", id);
    expect(data?.rsvps).toEqual(replies);
    expect(data?.attendingGuests).toBe(9);
    expect(data?.attendingResponses).toBe(2);
    expect(data?.declined).toBe(1);
    expect(data?.rsvps.map(r => rsvpSourceLabel(r.source))).toEqual(["Glavna pozivnica", "Pozivnica za par", "Pozivnica za par"]);
  });
});