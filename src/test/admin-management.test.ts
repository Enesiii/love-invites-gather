import { adminReminderSchedule } from "@/lib/admin-reminder-schedule";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  adminFieldsSchema,
  adminEditSchema,
  canPermanentlyDelete,
  nextNumberIsSafe,
  validateAdminDesign,
  invitationStatus,
} from "@/lib/admin-validation";
const db = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  single: vi.fn(),
  maybeSingle: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({
  createMiddleware: () => ({
    middleware: () => ({ server: (handler: unknown) => handler }),
    server: (handler: unknown) => handler,
  }),
  createServerFn: () => {
    const chain = {
      middleware: () => chain,
      inputValidator: (validate: (i: unknown) => unknown) => ({
        handler: (handler: (arg: { data: unknown }) => unknown) => (arg: { data: unknown }) =>
          handler({ data: validate(arg.data) }),
      }),
    };
    return chain;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
import {
  saveAdminInvitation,
  archiveAdminInvitations,
  deleteAdminTestInvitations,
  setAdminNextNumber,
  setAdminTemplate,
  saveAdminGuest,
  removeAdminMedia,
  getAdminWorkspace,
  getAdminAudit,
  getAdminInvitationDetail,
  retryAdminFileCleanup,
  getAdminDeletionImpact,
} from "@/lib/admin.functions";
const id = "00000000-0000-4000-8000-000000000001";
const key = "unit-admin-key-only";
const fields = {
  partner_one: "Ana",
  partner_two: "Mark",
  event_date: "2099-02-19",
  event_time: "17:00",
  venue: "Custom venue",
  address: "Unchanged address",
  message: "Custom text preserved",
  parents: null,
  maps_url: null,
  music: null,
  theme: "rose" as const,
  cover_pos_x: 50,
  cover_pos_y: 50,
  cover_zoom: 100,
  expected_guests: 200,
  admin_note: null,
  is_test: false,
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("ADMIN_KEY", key);
  for (const fn of [db.from, db.select, db.eq]) fn.mockReturnValue(db);
  db.single.mockResolvedValue({ data: { category: "wedding", theme: "rose" }, error: null });
  db.maybeSingle.mockResolvedValue({ data: { package: "classic" }, error: null });
  db.rpc.mockResolvedValue({ data: true, error: null });
});
describe("admin invitation preservation", () => {
  it.each(["wedding", "kanagjegji", "syneti"])(
    "updates the existing %s record using its revision without resetting relations",
    async (category) => {
      const theme =
        category === "kanagjegji" ? "k-traditional" : category === "syneti" ? "s-royal" : "rose";
      db.single.mockResolvedValue({ data: { category, theme }, error: null });
      await saveAdminInvitation({
        data: {
          key,
          id,
          revision: 7,
          fields: { ...fields, theme, partner_two: category === "wedding" ? "Mark" : "" },
          note: "Date correction",
        },
      });
      expect(db.rpc).toHaveBeenCalledWith("admin_save_invitation", {
        p_id: id,
        p_revision: 7,
        p_fields: expect.objectContaining({ event_date: "2099-02-19", message: fields.message }),
        p_note: "Date correction",
      });
      const args = db.rpc.mock.calls[0]?.[1];
      expect(args).not.toHaveProperty("p_order");
      expect(args).not.toHaveProperty("p_cover");
      expect(args.p_fields).not.toHaveProperty("language");
      expect(args.p_fields).not.toHaveProperty("invitation_number");
      expect(args.p_fields).not.toHaveProperty("activated_at");
    },
  );
  it("rejects immutable identifiers and payment state in edit fields", () => {
    for (const field of ["id", "invitation_number", "activated_at", "manage_token", "language"]) {
      expect(adminFieldsSchema.safeParse({ ...fields, [field]: "unauthorized" }).success).toBe(
        false,
      );
    }
  });
  it("rejects a template from another category", () =>
    expect(() => validateAdminDesign("kanagjegji", "rose", "classic")).toThrow());
  it("requires explicit commercial changes for a package change", () => {
    expect(() => validateAdminDesign("wedding", "royal", "classic")).toThrow();
    expect(() => validateAdminDesign("wedding", "royal", "classic", "premium")).not.toThrow();
  });
  it("reports conflicting revisions instead of claiming success", async () => {
    db.rpc.mockResolvedValue({ error: { message: "reload" } });
    await expect(saveAdminInvitation({ data: { key, id, revision: 7, fields } })).rejects.toThrow(
      "Rifreskojeni",
    );
  });
  it("rejects ambiguous or empty cover changes", () => {
    expect(
      adminEditSchema.safeParse({ key, id, revision: 7, fields, cover: { remove: false } }).success,
    ).toBe(false);
    expect(
      adminEditSchema.safeParse({
        key,
        id,
        revision: 7,
        fields,
        cover: { remove: true, base64: "both" },
      }).success,
    ).toBe(false);
    expect(
      adminEditSchema.safeParse({ key, id, revision: 7, fields, cover: { remove: true } }).success,
    ).toBe(true);
  });
  it("ordinary edits do not invent commercial changes", () =>
    expect(adminEditSchema.parse({ key, id, revision: 7, fields })).not.toHaveProperty("order"));
});
describe("archive, deletion and numbering rules", () => {
  it("archives and restores the same IDs", async () => {
    await archiveAdminInvitations({ data: { key, ids: [id], restore: false, note: "Test" } });
    expect(db.rpc).toHaveBeenLastCalledWith("admin_archive_invitations", {
      p_ids: [id],
      p_restore: false,
      p_note: "Test",
    });
    await archiveAdminInvitations({ data: { key, ids: [id], restore: true, note: "Restore" } });
    expect(db.rpc).toHaveBeenLastCalledWith("admin_archive_invitations", {
      p_ids: [id],
      p_restore: true,
      p_note: "Restore",
    });
  });
  it("any archived invitation, paid or not, is eligible for deletion", () => {
    expect(canPermanentlyDelete({ is_test: true, archived_at: "date" }, [])).toBe(true);
    expect(canPermanentlyDelete({ is_test: false, archived_at: "date" }, [])).toBe(true);
    expect(canPermanentlyDelete({ is_test: false, archived_at: "date" }, [{ status: "paid", paid_at: null }])).toBe(true);
    expect(canPermanentlyDelete({ is_test: true, archived_at: null }, [])).toBe(false);
    expect(
      canPermanentlyDelete({ is_test: true, archived_at: "date" }, [
        { status: "cancelled", paid_at: "date" },
      ]),
    ).toBe(true);
  });
  it("requires literal confirmation for bulk deletion", async () => {
    expect(() =>
      deleteAdminTestInvitations({ data: { key, ids: [id], confirmation: "no" } as never }),
    ).toThrow();
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it("rejects duplicate IDs in bulk operations", async () => {
    expect(() =>
      archiveAdminInvitations({ data: { key, ids: [id, id], restore: false } }),
    ).toThrow();
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it("never reuses reserved numbers", () => {
    expect(nextNumberIsSafe(10, 10)).toBe(false);
    expect(nextNumberIsSafe(9, 10)).toBe(false);
    expect(nextNumberIsSafe(11, 10)).toBe(true);
  });
  it("archived status takes precedence over payment activation", () =>
    expect(
      invitationStatus(
        { archived_at: "date", activated_at: "date", closed_at: null, event_date: "2099-02-19" },
        { status: "paid" },
      ),
    ).toBe("archived"));
  it("writes numbering changes only through the transactional RPC", async () => {
    await setAdminNextNumber({
      data: {
        key,
        kind: "invitation",
        next: 100,
        confirmation: "CHANGE NEXT NUMBER",
        note: "Explicit",
      },
    });
    expect(db.rpc).toHaveBeenCalledWith("admin_set_next_invitation_number", {
      p_next: 100,
      p_confirm: "CHANGE NEXT NUMBER",
      p_note: "Explicit",
    });
  });
});
describe("administrator authorization", () => {
  const calls = [
    () => getAdminDeletionImpact({data:{key:"invalid",ids:[id]}}),
    () => saveAdminInvitation({ data: { key: "invalid", id, revision: 0, fields } }),
    () => archiveAdminInvitations({ data: { key: "invalid", ids: [id], restore: false } }),
    () =>
      deleteAdminTestInvitations({
        data: { key: "invalid", ids: [id], confirmation: "DELETE INVITATIONS" },
      }),
    () =>
      setAdminNextNumber({
        data: { key: "invalid", kind: "invitation", next: 100, confirmation: "CHANGE NEXT NUMBER" },
      }),
    () => setAdminTemplate({ data: { key: "invalid", theme: "rose", active: false } }),
    () =>
      saveAdminGuest({
        data: {
          key: "invalid",
          id,
          guest_name: "Guest",
          attending: true,
          guest_count: 2,
          approval: "pending",
        },
      }),
    () =>
      removeAdminMedia({ data: { key: "invalid", id, mediaId: id, confirmation: "DELETE MEDIA" } }),
    () => getAdminWorkspace({ data: { key: "invalid" } }),
    () => getAdminAudit({ data: { key: "invalid" } }),
    () => getAdminInvitationDetail({ data: { key: "invalid", id } }),
    () => retryAdminFileCleanup({ data: { key: "invalid" } }),
  ];
  it.each(calls)("rejects invalid credentials before accessing any private data", async (call) => {
    await expect(call()).rejects.toThrow("Kodi i administrimit");
    expect(db.from).not.toHaveBeenCalled();
    expect(db.rpc).not.toHaveBeenCalled();
  });
});

describe("current event-date reminder schedule",()=>{
 it("recalculates the upcoming dates after an event date correction",()=>{
  expect(adminReminderSchedule("2027-02-19",id,[],"2027-02-01")).toEqual([{date:"2027-02-09",kind:"10d"},{date:"2027-02-16",kind:"3d"}]);
  expect(adminReminderSchedule("2027-02-25",id,[],"2027-02-01")).toEqual([{date:"2027-02-15",kind:"10d"},{date:"2027-02-22",kind:"3d"}]);
 });
 it("does not re-send a previously attempted kind after a date correction",()=>expect(adminReminderSchedule("2027-02-25",id,[{subscription_id:id,kind:"10d"}],"2027-02-01")).toEqual([{date:"2027-02-22",kind:"3d"}]));
 it("skips reminder dates already passed",()=>expect(adminReminderSchedule("2027-02-19",id,[],"2027-02-10")).toEqual([{date:"2027-02-16",kind:"3d"}]));
});
