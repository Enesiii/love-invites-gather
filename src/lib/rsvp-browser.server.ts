import { getCookie, getRequestHeader, getRequestUrl, setCookie, setResponseHeader } from "@tanstack/react-start/server";
import { isPublicInvitation } from "@/lib/invitation-url";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const rsvpCookieName = (invitationId: string) => `rsvp_${invitationId}`;

export function protectRsvpRequest() {
  setResponseHeader("Cache-Control", "private, no-store");
  const origin = getRequestHeader("origin");
  if (origin && origin !== getRequestUrl().origin) throw new Error("Kërkesa nuk lejohet.");
}

export async function requireOpenRsvpInvitation(id: string) {
  const inv = await supabaseAdmin.from("invitations")
    .select("id, closed_at, activated_at, archived_at, event_date, rsvp_one_time")
    .eq("id", id).is("archived_at", null).maybeSingle();
  if (inv.error || !inv.data) throw new Error("Ftesa nuk u gjet.");
  const order = await supabaseAdmin.from("payment_orders").select("status").eq("invitation_id", id).maybeSingle();
  if (order.error || !isPublicInvitation(inv.data, order.data?.status ?? null)) throw new Error("Ftesa nuk u gjet.");
  return { db: supabaseAdmin, oneTime: inv.data.rsvp_one_time === true };
}

export function readRsvpBrowserToken(id: string) {
  const token = getCookie(rsvpCookieName(id));
  return token && /^[0-9a-f]{64}$/.test(token) ? token : null;
}

export function writeRsvpBrowserToken(id: string, token: string, recorded: boolean) {
  setCookie(rsvpCookieName(id), token, {
    httpOnly: true, secure: true, sameSite: "none", path: "/",
    ...(recorded ? { maxAge: 60 * 60 * 24 * 365 } : {}),
  });
}

export function prepareRsvpBrowserToken(id: string) {
  const existing = readRsvpBrowserToken(id);
  if (existing) return existing;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
  writeRsvpBrowserToken(id, token, false);
  return token;
}

export async function rsvpTokenHash(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}