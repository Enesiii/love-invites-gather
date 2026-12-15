import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ from: vi.fn(), insert: vi.fn(), update: vi.fn(), select: vi.fn(), eq: vi.fn(), is: vi.fn(), single: vi.fn(), maybeSingle: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    handler: (handler: () => unknown) => handler,
    inputValidator: (validate: (input: unknown) => unknown) => ({ handler: (handler: (args: { data: unknown }) => unknown) => (args: { data: unknown }) => handler({ data: validate(args.data) }) }),
  }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
vi.mock("@/lib/admin.server", () => ({ assertTemplateAvailable: async () => {} }));
import { saveGuest, setExpectedGuests, updateInvitation } from "@/lib/invitations.functions";
import { coverProxyUrl } from "@/lib/private-media";

const token = "00000000-0000-4000-8000-000000000001";
const event = { token, partner_one: "Ana", partner_two: "Mark", event_date: "2099-02-19", event_time: "17:00", venue: "Venue", address: "", message: "" };
const guest = { token, guest_name: "Guest", attending: true, guest_count: 2 };

describe("owner panel rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const fn of [db.from, db.update, db.select, db.eq, db.is]) fn.mockReturnValue(db);
    db.insert.mockResolvedValue({ error: null });
    db.single.mockResolvedValue({ data: { category: "wedding", theme: "rose" }, error: null });
  });

  it("refuses guest changes and the guest target before payment is confirmed", async () => {
    db.maybeSingle.mockResolvedValue({ data: { id: token, activated_at: null }, error: null });
    await expect(saveGuest({ data: guest })).rejects.toThrow("Paneli nuk u gjet.");
    await expect(setExpectedGuests({ data: { token, expected_guests: 50 } })).rejects.toThrow("Paneli nuk u gjet.");
    expect(db.insert).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });

  it("refuses a Premium design on an invitation paid as Klasike", async () => {
    db.maybeSingle
      .mockResolvedValueOnce({ data: { id: token, activated_at: "2026-12-01T00:00:00Z" }, error: null })
      .mockResolvedValueOnce({ data: { package: "classic" }, error: null });
    await expect(updateInvitation({ data: { ...event, theme: "royal" } })).rejects.toThrow("Premium");
    expect(db.update).not.toHaveBeenCalled();
  });

  it("allows a Premium design on an invitation paid as Premium", async () => {
    db.maybeSingle
      .mockResolvedValueOnce({ data: { id: token, activated_at: "2026-12-01T00:00:00Z" }, error: null })
      .mockResolvedValueOnce({ data: { package: "premium" }, error: null });
    await expect(updateInvitation({ data: { ...event, theme: "royal" } })).resolves.toEqual({ ok: true });
  });

  it("points cover photos at the access-checked route, never at a storage link", () => {
    expect(coverProxyUrl("p", "FD-2026-000004", "inv/cover.jpg")).toMatch(/^\/api\/public\/cover\/p\/fd-2026-000004\?v=[a-z0-9]+$/);
  });
});
