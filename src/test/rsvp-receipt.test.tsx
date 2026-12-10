import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rsvpReceiptTexts } from "@/lib/rsvp-receipt";
import { invitationTexts } from "@/lib/invitation-text";
import { I18nProvider } from "@/lib/i18n";
const api = vi.hoisted(() => ({ status: vi.fn(), submit: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/invitations.functions", () => ({ getRsvpBrowserStatus: api.status, submitRsvp: api.submit }));
vi.mock("@/components/InvitationCard", () => ({ InvitationCard: () => <div data-testid="invitation-card">Invitation</div> }));
vi.mock("@/components/InvitationOpening", () => ({
  InvitationOpening: ({ onOpen }: { onOpen: () => void }) => <button onClick={onOpen}>Open invitation</button>,
  InvitationMusic: () => null,
}));
vi.mock("@/components/RsvpConfirmation", () => ({ RsvpConfirmation: () => <div data-testid="calendar-options" /> }));
import { PublicInvitationPage } from "@/components/PublicInvitationPage";

const invitation = {
  id: "00000000-0000-4000-8000-000000000001", category: "wedding", language: "sq",
  partner_one: "Enes", partner_two: "Selma", event_date: "2099-06-15", event_time: "17:00",
  venue: "Venue", address: null, message: null, parents: null, maps_url: null, music: null,
  theme: "rose", closed_at: null, cover_pos_x: 50, cover_pos_y: 50, cover_zoom: 100,
  public_number: "FD-2026-000001", canonical_path: "/ftesa/dasme/enes-dhe-selma/2099-06-15/fd-2026-000001",
  cover_url: null, gallery: [],
};
beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear();
  api.status.mockResolvedValue({ recorded: false });
  api.submit.mockResolvedValue({ ok: true, rsvpId: "reply-id", duplicate: false });
});
afterEach(cleanup);
const open = () => fireEvent.click(screen.getByRole("button", { name: "Open invitation" }));

describe("RSVP receipt and preserved guest form", () => {
  it.each(["sq", "sr", "tr", "en"] as const)("reopens a recorded %s invitation without a form, using saved language rather than website/device language", async language => {
    localStorage.setItem("ftesa-lang", language === "en" ? "sq" : "en");
    api.status.mockResolvedValue({ recorded: true });
    render(<I18nProvider><PublicInvitationPage inv={{ ...invitation, language }} /></I18nProvider>);
    open();
    await screen.findByRole("heading", { name: rsvpReceiptTexts[language].title });
    expect(screen.getByText(rsvpReceiptTexts[language].description, { exact: true })).toBeVisible();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByTestId("invitation-card")).toBeVisible();
    expect(api.submit).not.toHaveBeenCalled();
  });
  it("keeps normal fields/count/message, locks rapid clicks and retains calendar options after attendance", async () => {
    let finish: ((value: { ok: boolean; rsvpId: string; duplicate: boolean; oneTime: boolean }) => void) | undefined;
    api.submit.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    render(<PublicInvitationPage inv={invitation} />); open();
    const tx = invitationTexts.sq;
    fireEvent.change(await screen.findByRole("textbox", { name: tx.guestName }), { target: { value: "Enes Smaili" } });
    fireEvent.click(screen.getByRole("button", { name: tx.yes }));
    fireEvent.change(screen.getByRole("textbox", { name: tx.count }), { target: { value: "2" } });
    fireEvent.change(screen.getByRole("textbox", { name: tx.note }), { target: { value: "Personal message" } });
    const form = screen.getByRole("button", { name: tx.send }).closest("form")!;
    fireEvent.submit(form); fireEvent.submit(form);
    expect(api.submit).toHaveBeenCalledTimes(1);
    expect(api.submit).toHaveBeenCalledWith({ data: { invitation_id: invitation.id, guest_name: "Enes Smaili", attending: true, guest_count: 2, note: "Personal message", update: false } });
    await act(async () => finish?.({ ok: true, rsvpId: "reply-id", duplicate: false, oneTime: true }));
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByTestId("calendar-options")).toBeVisible();
    expect(screen.getByRole("heading", { name: rsvpReceiptTexts.sq.title })).toBeVisible();
  });
  it("shows the same friendly receipt after non-attendance without calendar options", async () => {
    render(<PublicInvitationPage inv={invitation} />); open();
    fireEvent.change(await screen.findByRole("textbox", { name: invitationTexts.sq.guestName }), { target: { value: "Guest" } });
    fireEvent.click(screen.getByRole("button", { name: invitationTexts.sq.no }));
    fireEvent.click(screen.getByRole("button", { name: invitationTexts.sq.send }));
    await screen.findByRole("heading", { name: rsvpReceiptTexts.sq.title });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByTestId("calendar-options")).toBeNull();
  });
  it("does not expose an empty form while status is unknown and permits retry after a failed check", async () => {
    api.status.mockRejectedValueOnce(new Error("unavailable")).mockResolvedValueOnce({ recorded: true });
    render(<PublicInvitationPage inv={invitation} />); open();
    expect(screen.queryByRole("textbox")).toBeNull();
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: rsvpReceiptTexts.sq.retry }));
    await waitFor(() => expect(screen.getByRole("heading", { name: rsvpReceiptTexts.sq.title })).toBeVisible());
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});