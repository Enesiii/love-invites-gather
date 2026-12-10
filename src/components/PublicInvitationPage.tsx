import { InvitationLanguageProvider, useI18n } from "@/lib/i18n";
import { invitationLanguage } from "@/lib/invitation-language";
import { invitationTexts } from "@/lib/invitation-text";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { InvitationCard } from "@/components/InvitationCard";
import { ClosedInvitation } from "@/components/ClosedInvitation";
import { RsvpConfirmation } from "@/components/RsvpConfirmation";
import { InvitationMusic, InvitationOpening } from "@/components/InvitationOpening";
import { Heart } from "lucide-react";
import { getRsvpBrowserStatus, submitRsvp } from "@/lib/invitations.functions";
import { rsvpReceiptTexts } from "@/lib/rsvp-receipt";
import { KanaMusic, KanaOpening } from "@/components/KanaOpening";
import { SynetiMusic, SynetiOpening } from "@/components/SynetiOpening";
import { useKanaText } from "@/lib/kanagjegji-i18n";
import { useSynetiText } from "@/lib/syneti-i18n";

import type { getCanonicalInvitation } from "@/lib/invitations.functions";
type PublicInvitation = NonNullable<Awaited<ReturnType<typeof getCanonicalInvitation>>>;

export function PublicInvitationPage({ inv }: { inv: PublicInvitation }) {
  return <InvitationLanguageProvider lang={invitationLanguage(inv.language)}><InviteContent inv={inv} /></InvitationLanguageProvider>;
}

function InviteContent({ inv }: { inv: PublicInvitation }) {
  const { lang } = useI18n();
  const guest = invitationTexts[lang];
  const submit = useServerFn(submitRsvp);
  const checkStatus = useServerFn(getRsvpBrowserStatus);
  const receipt = rsvpReceiptTexts[lang];
  const [name, setName] = useState("");
  const [attending, setAttending] = useState<boolean | null>(null);
  const [count, setCount] = useState(1);
  const [countText, setCountText] = useState("1");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [browserStatus, setBrowserStatus] = useState<"checking" | "ready" | "recorded" | "error">("checking");
  const [checkAttempt, setCheckAttempt] = useState(0);
  const submitting = useRef(false);
  const [editing, setEditing] = useState(false);
  const [rsvpId, setRsvpId] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (!opened || inv.closed_at) return;
    let current = true;
    setBrowserStatus("checking");
    void checkStatus({ data: { id: inv.id } }).then(
      result => { if (current) setBrowserStatus(result.recorded ? "recorded" : "ready"); },
      () => { if (current) setBrowserStatus("error"); },
    );
    return () => { current = false; };
  }, [opened, inv.id, inv.closed_at, checkStatus, checkAttempt]);
  const { k } = useKanaText();
  const { s } = useSynetiText();
  const kana = inv.category === "kanagjegji";
  const syneti = inv.category === "syneti";
  // Dasma ruan tekstet ekzistuese; Kanagjegji dhe Syneti përdorin përkthimet e veta.
  const tx = syneti
    ? s.invite
    : kana
    ? k.invite
    : { ...guest, name: guest.guestName };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current || browserStatus !== "ready") return;
    if (!name.trim()) {
      toast.error(tx.enterName);
      return;
    }
    if (attending === null) {
      toast.error(tx.chooseAttend);
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      const res = await submit({
        data: { invitation_id: inv.id, guest_name: name, attending, guest_count: count, note, update: editing },
      });
      setEditing(false);
      // Setting off: guests may answer again, as before.
      setBrowserStatus(res.oneTime === false ? "ready" : "recorded");
      if (!res.oneTime) toast.success(receipt.title);
      if (attending && !res.duplicate && res.rsvpId) setRsvpId(res.rsvpId);
    } catch (err) {
      toast.error(guest.error);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (inv.closed_at) {
    return <ClosedInvitation partnerOne={inv.partner_one} partnerTwo={inv.partner_two} theme={inv.theme} />;
  }

  return (
    <div lang={lang} className={syneti ? "syneti syneti-page syneti-guest guest-invitation" : kana ? "kana kana-page kana-guest guest-invitation" : `theme-${inv.theme} guest-invitation min-h-screen bg-background text-foreground`}>
      {!opened ? (syneti ? <SynetiOpening inv={inv} onOpen={() => setOpened(true)} /> : kana ? <KanaOpening inv={inv} onOpen={() => setOpened(true)} /> : <InvitationOpening inv={inv} onOpen={() => setOpened(true)} />) : (
      <main className="invitation-reveal mx-auto max-w-xl space-y-8 px-4 pb-14 pt-6 sm:px-6">
        <div className="flex justify-center">{syneti ? <SynetiMusic music={inv.music} /> : kana ? <KanaMusic music={inv.music} /> : <InvitationMusic />}</div>
        <InvitationCard inv={inv} showDirections />
        <section className="rsvp-section px-3 py-8 text-card-foreground sm:px-6">
          <Heart className="mx-auto mb-3 h-5 w-5 text-accent" strokeWidth={1} />
          <h2 className="font-display text-center text-4xl">{tx.rsvpTitle}</h2>
          {browserStatus === "recorded" ? (
            <>
              <div role="status" className="mt-4 space-y-2 text-center">
                <h3 className="font-display text-2xl">{receipt.title}</h3>
                <p className="text-muted-foreground">{receipt.description}</p>
                <Button type="button" variant="outline" onClick={() => { setEditing(true); setRsvpId(null); setBrowserStatus("ready"); }}>{receipt.update}</Button>
              </div>
              {rsvpId && (
              <RsvpConfirmation inv={inv} rsvpId={rsvpId} onClose={() => setRsvpId(null)} />
              )}
            </>
          ) : browserStatus === "checking" ? (
            <p role="status" className="mt-4 text-center text-muted-foreground">{receipt.checking}</p>
          ) : browserStatus === "error" ? (
            <div className="mt-4 space-y-3 text-center">
              <p role="alert">{guest.error}</p>
              <Button type="button" variant="outline" onClick={() => setCheckAttempt(n => n + 1)}>{receipt.retry}</Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="n">{tx.name}</Label>
                <Input id="n" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="outline" aria-pressed={attending === true} className="rsvp-choice min-h-11" onClick={() => setAttending(true)}>
                  {tx.yes}
                </Button>
                <Button type="button" variant="outline" aria-pressed={attending === false} className="rsvp-choice min-h-11" onClick={() => setAttending(false)}>
                  {tx.no}
                </Button>
              </div>
              {attending ? (
                <div className="space-y-2">
                  <Label htmlFor="c">{tx.count}</Label>
                  <Input
                    id="c"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder={tx.count}
                    value={countText}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, "").slice(0, 2);
                      setCountText(v);
                      if (v) setCount(Math.min(20, Math.max(1, Number(v))));
                    }}
                    onBlur={() => { if (!countText) setCountText(String(count)); else setCountText(String(Math.min(20, Math.max(1, Number(countText))))); }}
                  />
                </div>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="note">{tx.note}</Label>
                <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} />
              </div>
          <Button type="submit" disabled={busy} className="w-full">
                {busy ? tx.sending : tx.send}
              </Button>
            </form>
          )}
        </section>
        <div className="invitation-support">
          <p>{tx.footer}</p>
        </div>
      </main>
      )}
    </div>
  );
}
