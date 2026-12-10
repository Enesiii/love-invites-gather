import { useI18n } from "@/lib/i18n";
import { invitationTexts } from "@/lib/invitation-text";
import { format } from "date-fns";
import { enGB, sq, srLatn, tr } from "date-fns/locale";
import { Camera, Heart } from "lucide-react";
import { Countdown } from "@/components/Countdown";
import { MapsButton } from "@/components/MapsButton";
import { InvitationLocation } from "@/components/InvitationLocation";
import type { InvitationView } from "@/components/InvitationCard";
import botanical from "@/assets/wedding-botanical.png";

export function coverStyle(x = 50, y = 50, zoom = 100): React.CSSProperties {
  return {
    objectPosition: `${x}% ${y}%`,
    transform: `scale(${zoom / 100})`,
    transformOrigin: `${x}% ${y}%`,
  };
}

export function PremiumInvitation({ inv, showDirections }: { inv: InvitationView; showDirections: boolean }) {
  const { lang } = useI18n();
  const tx = invitationTexts[lang];
  const locale = { sq, sr: srLatn, tr, en: enGB }[lang];
  const d = inv.event_date ? new Date(`${inv.event_date}T12:00:00`) : null;
  const names = (
    <h2 className="premium-names">
      <span>{inv.partner_one || tx.name}</span>
      <em>{tx.and}</em>
      <span>{inv.partner_two || tx.name}</span>
    </h2>
  );
  const photo = inv.cover_url ? (
    <figure className="premium-photo">
      <img
        src={inv.cover_url}
        alt={`${inv.partner_one} dhe ${inv.partner_two}`}
        width={768}
        height={1024}
        decoding="async"
        style={coverStyle(inv.cover_pos_x ?? 50, inv.cover_pos_y ?? 50, inv.cover_zoom ?? 100)}
      />
    </figure>
  ) : inv.photoPlaceholder ? (
    <figure className="premium-photo premium-photo-empty">
      <Camera className="h-8 w-8" aria-hidden="true" />
      <span>{tx.photo}</span>
    </figure>
  ) : null;

  return (
    <div className={`theme-${inv.theme} premium premium-${inv.theme}`}>
      <article className="premium-card">
        {inv.theme === "floral" ? (
          <>
            <img src={botanical} alt="" aria-hidden="true" className="premium-floral premium-floral-top" />
            <img src={botanical} alt="" aria-hidden="true" className="premium-floral premium-floral-bottom" />
          </>
        ) : null}
        <header className="premium-hero">
          {inv.theme === "minimal" ? (
            <>
              {photo}
              <div className="premium-overlay">
                <p className="premium-kicker">{tx.marry}</p>
                {names}
              </div>
            </>
          ) : (
            <>
              <p className="premium-kicker">{tx.heading}</p>
              {photo}
              {names}
            </>
          )}
        </header>
        <div className="premium-body">
          <div className="premium-ornament" aria-hidden="true">
            <span /> <Heart className="h-4 w-4" /> <span />
          </div>
          <div className="premium-date">
            <span>{d ? format(d, "EEEE", { locale }) : tx.day}</span>
            <strong>{d ? d.getDate() : "--"}</strong>
            <span>{inv.event_time || tx.time}</span>
          </div>
          <p className="premium-month">{d ? format(d, "MMMM yyyy", { locale }) : tx.month}</p>
          <InvitationLocation venue={inv.venue} address={inv.address} />
          {inv.event_date ? <Countdown eventDate={inv.event_date} eventTime={inv.event_time} /> : null}
          {showDirections ? <MapsButton venue={inv.venue} address={inv.address} /> : null}
          {inv.message ? <p className="premium-message">“{inv.message}”</p> : null}
          <p className="premium-sign">{tx.love}</p>
        </div>
      </article>
    </div>
  );
}
