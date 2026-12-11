import { beforeEach, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";

const mocks = vi.hoisted(() => ({
  cookies: new Map<string, string>(), from: vi.fn(), setCookie: vi.fn(), header: vi.fn(),
  setResponseHeader: vi.fn(), notify: vi.fn(), writes: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  inputValidator: (validate: (input: unknown) => unknown) => ({
    handler: (handler: (input: { data: unknown }) => unknown) => (input: { data: unknown }) => handler({ data: validate(input.data) }),
  }),
}) }));
vi.mock("@tanstack/react-start/server", () => ({
  getCookie: (name: string) => mocks.cookies.get(name), setCookie: mocks.setCookie,
  getRequestHeader: mocks.header, getRequestUrl: () => new URL("https://ftesa-jone.com/_serverFn/test"),
  setResponseHeader: mocks.setResponseHeader,
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/lib/owner-push.server", () => ({ notifyOwnerOfRsvp: mocks.notify }));
import { getRsvpBrowserStatus, submitRsvp } from "@/lib/invitations.functions";
import { coupleInvitationTexts } from "@/lib/couple-invitation";
import { readRsvpBrowserToken, rsvpCookieName, rsvpTokenHash } from "@/lib/rsvp-browser.server";

const id = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
type Reply = { id: string; invitation_id: string; browser_token_hash: string; guest_name: string; attending: boolean; guest_count: number; note: string | null; approval: string };
let rows: Map<string, Reply>;
let failWrite: boolean;
let inactive: boolean;
let oneTime: boolean;
let inserts: unknown[];
let language: "sq" | "sr" | "tr" | "en";
const input = (invitation_id = id) => ({ data: { invitation_id, guest_name: "Enes Smaili", attending: true, guest_count: 2, note: "Ju faleminderit" } });

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  vi.clearAllMocks(); mocks.cookies.clear(); rows = new Map(); failWrite = false; inactive = false; oneTime = true; inserts = []; language = "sq";
  mocks.header.mockReturnValue("https://ftesa-jone.com");
  mocks.setCookie.mockImplementation((name: string, value: string) => mocks.cookies.set(name, value));
  mocks.from.mockImplementation((table: string) => {
    const filters: Record<string, string> = {};
    let payload: Reply | undefined;
    const query = {
      eq: (key: string, value: string) => { filters[key] = value; return query; },
      is: () => query,
      insert: (data: unknown) => { inserts.push(data); return { select: () => ({ single: async () => ({ data: { id: `new-${inserts.length}` }, error: null }) }) }; },
      update: (data: Partial<Reply>) => { payload = undefined; (query as { patch?: Partial<Reply> }).patch = data; return query; },
      upsert: (data: Reply, options: unknown) => { payload = data; mocks.writes(data, options); return query; },
      select: () => {
        const patch = (query as { patch?: Partial<Reply> }).patch;
        if (patch) {
          const row = rows.get(`${filters["invitation_id"]}:${filters["browser_token_hash"]}`);
          if (row) Object.assign(row, patch);
          return Promise.resolve({ data: row ? [{ id: row.id }] : [], error: null });
        }
        if (!payload) return query;
        if (failWrite) return Promise.resolve({ data: null, error: { message: "failure" } });
        const key = `${payload.invitation_id}:${payload.browser_token_hash}`;
        if (rows.has(key)) return Promise.resolve({ data: [], error: null });
        const record = { ...payload, id: crypto.randomUUID() };
        rows.set(key, record);
        return Promise.resolve({ data: [{ id: record.id }], error: null });
      },
      maybeSingle: async () => {
        if (table === "invitations") return { data: inactive ? null : { id: filters["id"], activated_at: "2026-01-01", archived_at: null, closed_at: null, event_date: "2099-06-15", rsvp_one_time: oneTime, language }, error: null };
        if (table === "payment_orders") return { data: { status: "paid" }, error: null };
        const row = rows.get(`${filters["invitation_id"]}:${filters["browser_token_hash"]}`);
        return { data: row ? { id: row.id } : null, error: null };
      },
    };
    return query;
  });
});

describe("invitation-specific browser RSVP protection (isolated storage)", () => {
  it("prepares an anonymous secure session cookie, saves count and message, then retains the receipt", async () => {
    expect(await getRsvpBrowserStatus({ data: { id } })).toEqual({ recorded: false, oneTime: true });
    const token = readRsvpBrowserToken(id)!;
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(token).not.toContain("Enes");
    expect(mocks.setCookie).toHaveBeenLastCalledWith(rsvpCookieName(id), token, { httpOnly: true, secure: true, sameSite: "none", path: "/" });
    const result = await submitRsvp(input());
    expect(result.duplicate).toBe(false);
    expect([...rows.values()][0]).toMatchObject({ guest_name: "Enes Smaili", attending: true, guest_count: 2, note: "Ju faleminderit", approval: "pending" });
    expect([...rows.values()][0]?.browser_token_hash).toBe(await rsvpTokenHash(token));
    expect([...rows.values()][0]?.browser_token_hash).not.toBe(token);
    expect(mocks.setCookie).toHaveBeenLastCalledWith(rsvpCookieName(id), token, expect.objectContaining({ maxAge: 31536000 }));
    expect(await getRsvpBrowserStatus({ data: { id } })).toEqual({ recorded: true, oneTime: true });
    expect(mocks.notify).toHaveBeenCalledExactlyOnceWith(result.rsvpId);
  });
  it("does not insert or overwrite a second response even with a different name", async () => {
    await getRsvpBrowserStatus({ data: { id } });
    const first = await submitRsvp(input());
    const again = await submitRsvp({ data: { ...input().data, guest_name: "Other name", guest_count: 8 } });
    expect(again).toEqual({ ...first, duplicate: true });
    expect(rows.size).toBe(1);
    expect([...rows.values()][0]).toMatchObject({ guest_name: "Enes Smaili", guest_count: 2 });
    expect(mocks.notify).toHaveBeenCalledTimes(1);
    expect(mocks.writes).toHaveBeenCalledWith(expect.anything(), { onConflict: "invitation_id,browser_token_hash", ignoreDuplicates: true });
  });
  it("simultaneous attempts with the same prepared cookie produce one response and one notification", async () => {
    await getRsvpBrowserStatus({ data: { id } });
    const settled = await Promise.allSettled(Array.from({ length: 6 }, () => submitRsvp(input())));
    const results = settled.map(result => { if (result.status === "rejected") throw result.reason; return result.value; });
    expect(rows.size).toBe(1);
    expect(results.filter(result => !result.duplicate)).toHaveLength(1);
    expect(new Set(results.map(result => result.rsvpId)).size).toBe(1);
    expect(mocks.notify).toHaveBeenCalledTimes(1);
  });
  it("permits another invitation on the same browser with a separate cookie", async () => {
    await getRsvpBrowserStatus({ data: { id } }); await submitRsvp(input());
    expect(await getRsvpBrowserStatus({ data: { id: other } })).toEqual({ recorded: false, oneTime: true });
    expect(readRsvpBrowserToken(id)).not.toBe(readRsvpBrowserToken(other));
    expect((await submitRsvp(input(other))).duplicate).toBe(false);
    expect(rows.size).toBe(2);
  });
  it("preserves non-attendance behavior and saves zero attendees", async () => {
    await getRsvpBrowserStatus({ data: { id } });
    await submitRsvp({ data: { ...input().data, attending: false, note: "" } });
    expect([...rows.values()][0]).toMatchObject({ attending: false, guest_count: 0, note: null });
  });
  it("rejects missing or malformed cookies without saving or notifying", async () => {
    await expect(submitRsvp(input())).rejects.toThrow();
    mocks.cookies.set(rsvpCookieName(id), "guest-name");
    await expect(submitRsvp(input())).rejects.toThrow();
    expect(rows.size).toBe(0); expect(mocks.notify).not.toHaveBeenCalled();
  });
  it("does not mark failed saves successful and allows a retry", async () => {
    await getRsvpBrowserStatus({ data: { id } }); failWrite = true;
    await expect(submitRsvp(input())).rejects.toThrow();
    expect(await getRsvpBrowserStatus({ data: { id } })).toEqual({ recorded: false, oneTime: true });
    failWrite = false;
    expect((await submitRsvp(input())).duplicate).toBe(false);
  });
  it("blocks inactive invitations and cross-origin writes before setting identity or storing a reply", async () => {
    inactive = true; await expect(getRsvpBrowserStatus({ data: { id } })).rejects.toThrow();
    expect(mocks.setCookie).not.toHaveBeenCalled();
    inactive = false; mocks.header.mockReturnValue("https://unrelated.example");
    await expect(getRsvpBrowserStatus({ data: { id } })).rejects.toThrow();
    await expect(submitRsvp(input())).rejects.toThrow();
    expect(rows.size).toBe(0);
  });
  it("supports accepted recognition limits after cookies are deleted", async () => {
    await getRsvpBrowserStatus({ data: { id } }); await submitRsvp(input());
    mocks.cookies.clear();
    expect(await getRsvpBrowserStatus({ data: { id } })).toEqual({ recorded: false, oneTime: true });
    expect((await submitRsvp(input())).duplicate).toBe(false);
    expect(rows.size).toBe(2);
  });
  it("ON: lets the same browser update its existing response without a new record", async () => {
    await getRsvpBrowserStatus({ data: { id } }); await submitRsvp(input());
    const changed = await submitRsvp({ data: { ...input().data, guest_count: 4, update: true } });
    expect(changed.updated).toBe(true);
    expect(rows.size).toBe(1);
    expect([...rows.values()][0]).toMatchObject({ guest_count: 4 });
    expect(mocks.notify).toHaveBeenCalledTimes(1);
  });
  it("OFF (default): repeated submissions are all saved without cookies", async () => {
    oneTime = false;
    expect(await getRsvpBrowserStatus({ data: { id } })).toEqual({ recorded: false, oneTime: false });
    await submitRsvp(input()); await submitRsvp(input());
    expect(inserts).toHaveLength(2);
    expect(inserts[0]).not.toHaveProperty("browser_token_hash");
    expect(mocks.setCookie).not.toHaveBeenCalled();
    expect(mocks.notify).toHaveBeenCalledTimes(2);
  });
});


describe("couple RSVP source on the original invitation (isolated)", () => {
  it.each(["sq", "sr", "tr", "en"] as const)("rejects more than two with the saved %s language, before storing or notifying", async lang => {
    language = lang; oneTime = false;
    for (const guest_count of [0, 3, 20, 21, 2000, 1.5]) {
      await expect(submitRsvp({ data: { ...input().data, source: "couple", guest_count } })).rejects.toThrow(coupleInvitationTexts[lang].invalidCount);
    }
    expect(inserts).toHaveLength(0); expect(mocks.notify).not.toHaveBeenCalled();
  });
  it("keeps both sources under the same invitation, with independent one-time cookies and updates", async () => {
    await getRsvpBrowserStatus({ data: { id } });
    const first = await submitRsvp(input());
    await getRsvpBrowserStatus({ data: { id, source: "couple" } });
    const couple = await submitRsvp({ data: { ...input().data, source: "couple" } });
    expect(couple.rsvpId).not.toBe(first.rsvpId);
    expect(rows.size).toBe(2);
    expect(readRsvpBrowserToken(id, "couple")).not.toBe(readRsvpBrowserToken(id));
    expect([...rows.values()]).toEqual(expect.arrayContaining([expect.objectContaining({ invitation_id: id, source: "couple", guest_count: 2 })]));
    expect((await getRsvpBrowserStatus({ data: { id, source: "couple" } })).recorded).toBe(true);
    const updated = await submitRsvp({ data: { ...input().data, source: "couple", guest_count: 1, update: true } });
    expect(updated.rsvpId).toBe(couple.rsvpId);
    expect(rows.size).toBe(2);
    expect([...rows.values()].find(r => r.id === first.rsvpId)?.guest_count).toBe(2);
    expect([...rows.values()].find(r => r.id === couple.rsvpId)?.guest_count).toBe(1);
    expect(mocks.notify).toHaveBeenCalledTimes(2);
  });
  it("scopes hashes by source even if cookie tokens are identical", async () => {
    const token = "a".repeat(64);
    expect(await rsvpTokenHash(token, "couple")).not.toBe(await rsvpTokenHash(token));
  });
  it("keeps main maximum twenty and accepts couple declines with zero stored attendees", async () => {
    oneTime = false;
    await submitRsvp({ data: { ...input().data, guest_count: 20 } });
    await submitRsvp({ data: { ...input().data, source: "couple", attending: false } });
    expect(inserts[0]).toMatchObject({ invitation_id: id, guest_count: 20 });
    expect(inserts[1]).toMatchObject({ invitation_id: id, source: "couple", attending: false, guest_count: 0 });
    expect(() => submitRsvp({ data: { ...input().data, guest_count: 21 } })).toThrow();
    expect(mocks.setCookie).not.toHaveBeenCalled();
  });
});
