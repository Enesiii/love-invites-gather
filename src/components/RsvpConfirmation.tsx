import { invitationUrl } from "@/lib/invitation-url";
import { useI18n } from "@/lib/i18n";
import { invitationTexts } from "@/lib/invitation-text";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Bell, Calendar, Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadIcs, googleCalendarUrl, type WeddingEvent } from "@/lib/calendar";
import { locationHref } from "@/lib/invitation-location";
import { declinePush, recordCalendarChoice, savePushSubscription } from "@/lib/reminders.functions";
import { VAPID_PUBLIC_KEY } from "@/lib/site-config";

interface ConfirmationInvitation {
  id: string;
  canonical_path: string;
  category?: string;
  language?: string | null;
  partner_one: string;
  partner_two: string;
  event_date: string;
  event_time: string;
  venue: string;
  address: string | null;
}

type PushState =
  | "idle"
  | "busy"
  | "subscribed"
  | "declined"
  | "unsupported"
  | "open-in-new-tab"
  | "denied"
  | "error";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// Ekrani i konfirmimit pas RSVP: opsione kalendari + njoftime push (opsionale).
export function RsvpConfirmation({ inv, rsvpId, proof, onClose }: { inv: ConfirmationInvitation; rsvpId: string; proof: string; onClose: () => void }) {
  const { lang } = useI18n();
  const tx = invitationTexts[lang].confirmation;
  const recordChoice = useServerFn(recordCalendarChoice);
  const saveSubscription = useServerFn(savePushSubscription);
  const decline = useServerFn(declinePush);
  const [pushState, setPushState] = useState<PushState>("idle");

  const event: WeddingEvent = {
    language: lang,
    category: inv.category ?? "wedding",
    partnerOne: inv.partner_one,
    partnerTwo: inv.partner_two,
    date: inv.event_date,
    time: inv.event_time,
    venue: inv.venue,
    address: inv.address,
    mapsUrl: locationHref(inv.venue, inv.address),
    invitationUrl: invitationUrl(inv.canonical_path),
  };

  function onGoogleCalendar() {
    window.open(googleCalendarUrl(event), "_blank", "noopener,noreferrer");
    void recordChoice({ data: { rsvpId, proof, choice: "google" } });
  }

  function onDownloadIcs() {
    downloadIcs(event);
    void recordChoice({ data: { rsvpId, proof, choice: "ics" } });
  }

  async function onEnablePush() {
    setPushState("busy");
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        setPushState("unsupported");
        return;
      }
      if (window.top !== window.self) {
        setPushState("open-in-new-tab");
        return;
      }
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState("denied");
        return;
      }
      const registration = await navigator.serviceWorker.register("/push-sw.js");
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
      });
      const key = subscription.getKey("p256dh");
      const auth = subscription.getKey("auth");
      if (!key || !auth) throw new Error("missing keys");
      const toB64 = (buf: ArrayBuffer) =>
        btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      await saveSubscription({
        data: {
          rsvpId,
          proof,
          endpoint: subscription.endpoint,
          p256dh: toB64(key),
          auth: toB64(auth),
          userAgent: navigator.userAgent,
        },
      });
      setPushState("subscribed");
    } catch (err) {
      console.error("push subscribe failed", err);
      setPushState("error");
    }
  }

  async function onDeclinePush() {
    setPushState("declined");
    try {
      await decline({ data: { rsvpId, proof } });
    } catch {
      // Refuzimi mbetet vendor edhe nëse ruajtja dështon.
    }
  }

  return (
    <div className="mt-4 space-y-5 text-center">
      <div>
        <h3 className="font-display text-2xl">{tx.title}</h3>
        <p className="mt-2 text-muted-foreground">
          {tx.desc}
        </p>
      </div>

      <div className="rounded-lg border border-border bg-background/60 p-4">
        <p className="text-sm text-muted-foreground">
          {tx.calendar}
        </p>
        <div className="mt-3 grid gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={onGoogleCalendar}>
            <Calendar className="h-4 w-4" /> {tx.google}
          </Button>
          <Button type="button" variant="outline" className="min-h-11" onClick={onDownloadIcs}>
            <Calendar className="h-4 w-4" /> {tx.apple}
          </Button>
          <Button type="button" variant="outline" className="min-h-11" onClick={onDownloadIcs}>
            <Download className="h-4 w-4" /> {tx.ics}
          </Button>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-background/60 p-4">
        <p className="text-sm text-muted-foreground">
          {tx.push}
        </p>
        {pushState === "idle" || pushState === "busy" ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Button type="button" className="min-h-11" disabled={pushState === "busy"} onClick={() => void onEnablePush()}>
              <Bell className="h-4 w-4" /> {pushState === "busy" ? tx.busy : tx.enable}
            </Button>
            <Button type="button" variant="ghost" className="min-h-11" onClick={() => void onDeclinePush()}>
              {tx.decline}
            </Button>
          </div>
        ) : (
          <p className="mt-3 text-sm" role="status">
            {pushState === "subscribed" && tx.subscribed}
            {pushState === "declined" && tx.declined}
            {pushState === "unsupported" && tx.unsupported}
            {pushState === "open-in-new-tab" && tx.newTab}
            {pushState === "denied" && tx.denied}
            {pushState === "error" && tx.error}
          </p>
        )}
      </div>

      <Button type="button" variant="ghost" size="sm" onClick={onClose}>
        <X className="h-4 w-4" /> {tx.close}
      </Button>
    </div>
  );
}
