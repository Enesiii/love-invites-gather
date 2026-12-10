import { useI18n } from "@/lib/i18n";
import { invitationTexts } from "@/lib/invitation-text";
import { Heart } from "lucide-react";

export function ClosedInvitation({
  partnerOne,
  partnerTwo,
  theme,
}: {
  partnerOne: string;
  partnerTwo: string;
  theme: string;
}) {
  const { lang } = useI18n();
  const tx = invitationTexts[lang];
  return (
    <div className={`theme-${theme} guest-invitation min-h-screen bg-background text-foreground`}>
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
        <Heart className="mb-4 h-6 w-6 text-accent" strokeWidth={1} />
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">{tx.closed}</p>
        <h1 className="font-display mt-3 text-4xl sm:text-5xl">
          {partnerOne} {tx.and} {partnerTwo}
        </h1>
        <p className="mt-5 text-muted-foreground">
          {tx.closedDesc}
        </p>
      </main>
    </div>
  );
}
