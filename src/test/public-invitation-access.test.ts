import { beforeEach, describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({ from: vi.fn(), select: vi.fn(), eq: vi.fn(), not: vi.fn(), is: vi.fn(), maybeSingle: vi.fn(), storage: { from: vi.fn() } }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn() }));
import { setResponseHeader } from "@tanstack/react-start/server";
import { readPublicInvitation } from "@/lib/public-invitation.server";
const row = { id: "00000000-0000-4000-8000-000000000001", partner_one: "Ardit", partner_two: "Ela", event_date: "2099-06-15", activated_at: "2026-01-01", archived_at: null, closed_at: null, cover_path: null, public_number: "FD-2026-000014", canonical_path: "/ftesa/dasme/ardit-dhe-ela/2099-06-15/fd-2026-000014" };
beforeEach(() => {
  vi.clearAllMocks();
  for (const fn of [db.from, db.select, db.eq, db.not, db.is]) fn.mockReturnValue(db);
  db.maybeSingle.mockResolvedValueOnce({ data: row, error: null }).mockResolvedValueOnce({ data: { status: "paid" }, error: null });
});
describe("protected public URL resolution", () => {
  it("resolves by the indexed invitation identifier and returns no management credentials", async () => {
    const result = await readPublicInvitation({ number: "fd-2026-000014" });
    expect(db.eq).toHaveBeenCalledWith("public_number", "FD-2026-000014");
    expect(result?.canonical_path).toBe(row.canonical_path);
    expect(db.select.mock.calls[0]?.[0]).not.toContain("manage_token");
    expect(result).not.toHaveProperty("activated_at");
    expect(setResponseHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  });
  it("resolves legacy UUIDs to the same canonical invitation", async () => {
    expect((await readPublicInvitation({ id: row.id }))?.canonical_path).toBe(row.canonical_path);
    expect(db.eq).toHaveBeenCalledWith("id", row.id);
  });
  it("returns no private data or signed media for cancelled orders", async () => {
    db.maybeSingle.mockReset().mockResolvedValueOnce({ data: { ...row, cover_path: "private/photo.webp" }, error: null }).mockResolvedValueOnce({ data: { status: "cancelled" }, error: null });
    expect(await readPublicInvitation({ number: "fd-2026-000014" })).toBeNull();
    expect(db.storage.from).not.toHaveBeenCalled();
  });
  it("returns missing before querying payments or photos for unpaid invitations", async () => {
    db.maybeSingle.mockReset().mockResolvedValueOnce({ data: null, error: null });
    expect(await readPublicInvitation({ number: "fd-2026-000014" })).toBeNull();
    expect(db.from).toHaveBeenCalledTimes(1);
    expect(db.not).toHaveBeenCalledWith("activated_at", "is", null);
    expect(db.is).toHaveBeenCalledWith("archived_at", null);
    expect(db.is).toHaveBeenCalledWith("closed_at", null);
  });
  it("fails closed if the payment verification cannot be read", async () => {
    db.maybeSingle.mockReset().mockResolvedValueOnce({ data: row, error: null }).mockResolvedValueOnce({ data: null, error: { message: "unavailable" } });
    await expect(readPublicInvitation({ number: "fd-2026-000014" })).rejects.toThrow();
    expect(db.storage.from).not.toHaveBeenCalled();
  });
});
