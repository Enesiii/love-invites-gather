import { CalendarDays, Clock, Heart } from "lucide-react";
import { InvitationLocation } from "@/components/InvitationLocation";
import { Countdown } from "@/components/Countdown";
import { categoryInvitationDate } from "@/lib/category-invitation-date";
import { format } from "date-fns";
import { enGB, sq, srLatn, tr } from "date-fns/locale";
import { InvitationLanguageProvider, useI18n } from "@/lib/i18n";
import { invitationLanguage } from "@/lib/invitation-language";
import { invitationTexts } from "@/lib/invitation-text";
import { MapsButton } from "@/components/MapsButton";
import { PremiumInvitation } from "@/components/PremiumInvitation";
import { isKanagjegjiTheme, isPremiumTheme, isSynetiTheme } from "@/lib/themes";
import { KanagjegjiInvitation } from "@/components/KanagjegjiInvitation";
import { SynetiInvitation } from "@/components/SynetiInvitation";
import botanical from "@/assets/wedding-botanical.png";
import archFloral from "@/assets/arch-floral.webp";
import goldFloral from "@/assets/gold-floral-background.webp.asset.json";

export type InvitationView = {
  language?: string | null;
  category?: string | null;
  parents?: string | null;
  music?: string | null;
  maps_url?: string | null;
  partner_one: string;
  partner_two: string;
  event_date: string;
  event_time: string;
  venue: string;
  address?: string | null;
  message?: string | null;
  theme: string;
  // Vetëm për dizajnet Premium.
  cover_url?: string | null;
  cover_pos_x?: number;
  cover_pos_y?: number;
  cover_zoom?: number;
  gallery?: string[];
  photoPlaceholder?: boolean;
};

export function InvitationCard({ inv, showDirections = false }: { inv: InvitationView; showDirections?: boolean }) {
  const { lang: siteLang } = useI18n();
  const lang = inv.language === undefined ? siteLang : invitationLanguage(inv.language);
  return <InvitationLanguageProvider lang={lang}><InvitationDesign inv={inv} showDirections={showDirections} /></InvitationLanguageProvider>;
}

function InvitationDesign({ inv, showDirections }: { inv: InvitationView; showDirections: boolean }) {
  const { lang } = useI18n();
  const tx = invitationTexts[lang];
  const locale = { sq, sr: srLatn, tr, en: enGB }[lang];
  if (isKanagjegjiTheme(inv.theme)) return <KanagjegjiInvitation inv={inv} showDirections={showDirections} />;
  if (isSynetiTheme(inv.theme)) return <SynetiInvitation inv={inv} showDirections={showDirections} />;
  if (isPremiumTheme(inv.theme)) return <PremiumInvitation inv={inv} showDirections={showDirections} />;
  const directions = showDirections ? <MapsButton venue={inv.venue} address={inv.address} /> : null;
  if (inv.theme === "arch") {
    const d = inv.event_date ? new Date(`${inv.event_date}T12:00:00`) : null;
    return (
      <div className="theme-arch">
        <div className="arch-invitation">
          <img src={archFloral} alt="" width={768} height={1024} className="arch-frame" />
          <div className="arch-content text-center text-card-foreground">
            <p className="arch-kicker">{tx.families}</p>
            <h2 className="arch-names text-primary">
              <span>{inv.partner_one || tx.name}</span>
              <span className="arch-amp">{tx.and}</span>
              <span>{inv.partner_two || tx.name}</span>
            </h2>
            <p className="arch-kicker">{tx.celebrate}</p>
            <div className="arch-date">
              <span>{d ? format(d, "EEEE", { locale }) : tx.day}</span>
              <strong>{d ? d.getDate() : "--"}</strong>
              <span>{inv.event_time || tx.time}</span>
            </div>
            <p className="arch-month">{d ? format(d, "MMMM yyyy", { locale }) : tx.month}</p>
            <InvitationLocation venue={inv.venue} address={inv.address} />
            {inv.event_date ? <Countdown eventDate={inv.event_date} eventTime={inv.event_time} /> : null}
            {directions}
            {inv.message ? <p className="arch-message font-display text-lg italic text-muted-foreground">“{inv.message}”</p> : null}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className={`theme-${inv.theme}`}>
      <div className="luxury-invitation rounded-sm border border-border bg-card p-3 shadow-[var(--shadow-soft)]">
        {inv.theme === "gold" ? (
          <img src={goldFloral.url} alt="" width={1024} height={1536} fetchPriority="high" className="invitation-gold-background" />
        ) : <>
          <img src={botanical} alt="" width={1024} height={1024} className="invitation-botanical botanical-top" />
          <img src={botanical} alt="" width={1024} height={1024} className="invitation-botanical botanical-bottom" />
        </>}
        <div className="invitation-inner border border-accent px-5 py-16 text-center text-card-foreground sm:px-12">
          <Heart className="mx-auto mb-5 h-5 w-5 text-accent" strokeWidth={1} />
          <p className="text-xs text-muted-foreground">
            {tx.heading}
          </p>
          <h2 className="font-display invitation-couple mt-6 text-5xl font-medium leading-tight text-primary sm:text-6xl">
            {inv.partner_one || tx.name}
            <span className="my-1 block text-3xl italic text-accent">{tx.and}</span>
            {inv.partner_two || tx.name}
          </h2>
          <div className="invitation-divider mx-auto my-8"><span>✦</span></div>
          <div className="space-y-2 text-sm">
            <p className="flex items-center justify-center gap-2 capitalize">
              <CalendarDays className="h-4 w-4 text-primary" />
              {categoryInvitationDate(inv.event_date, lang) || tx.date}
            </p>
            <p className="flex items-center justify-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              {inv.event_time}
            </p>
            <InvitationLocation venue={inv.venue} address={inv.address} />
          </div>
          {inv.event_date ? <Countdown eventDate={inv.event_date} eventTime={inv.event_time} /> : null}
          {directions}
          {inv.message ? (
            <p className="font-display invitation-message mx-auto mt-8 max-w-sm text-xl italic text-muted-foreground">
              “{inv.message}”
            </p>
          ) : null}
          <p className="mt-10 text-xs text-muted-foreground">{tx.love}</p>
        </div>
      </div>
    </div>
  );
}
