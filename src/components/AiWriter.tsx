import { useI18n, type Lang } from "@/lib/i18n";
import { invitationTexts } from "@/lib/invitation-text";
import { useSession } from "@/hooks/use-session";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { generateInvitationText, TONES } from "@/lib/ai-text.functions";

type Tone = keyof typeof TONES;
const TONE_LABELS: Record<Tone, string> = { classic: "Klasik", warm: "I ngrohtë", modern: "Modern", poetic: "Poetik" };
const SIGN_IN_TEXT: Record<Lang, { message: string; action: string }> = {
  sq: { message: "Hyni në llogari për të krijuar tekst me AI.", action: "Hyr në llogari" },
  sr: { message: "Prijavite se na nalog da biste kreirali tekst pomoću AI.", action: "Prijavi se" },
  tr: { message: "AI ile metin oluşturmak için hesabınıza giriş yapın.", action: "Giriş yap" },
  en: { message: "Sign in to your account to create text with AI.", action: "Sign in" },
};

export function AiWriter({
  details,
  onText,
}: {
  details: { partner_one: string; partner_two: string; event_date: string; event_time: string; venue: string };
  onText: (text: string) => void;
}) {
  const { lang } = useI18n();
  const tx = invitationTexts[lang].ai;
  const session = useSession();
  const generate = useServerFn(generateInvitationText);
  const [tone, setTone] = useState<Tone>("classic");
  const [extra, setExtra] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!details.partner_one.trim() || !details.partner_two.trim()) {
      setError(tx.names);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await generate({ data: { ...details, language: lang, tone, details: extra } });
      onText(res.text);
      toast.success(tx.success);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Teksti nuk u krijua.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      <p className="flex items-center gap-2 text-sm font-medium">
        <Sparkles className="h-4 w-4 text-primary" /> {tx.title}
      </p>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(TONE_LABELS) as Tone[]).map((t) => (
          <Button key={t} type="button" size="sm" variant={tone === t ? "default" : "outline"} onClick={() => setTone(t)}>
            {tx.tones[(Object.keys(TONE_LABELS) as Tone[]).indexOf(t)]}
          </Button>
        ))}
      </div>
      <Input
        aria-label={tx.details}
        placeholder={tx.placeholder}
        value={extra}
        maxLength={300}
        onChange={(e) => setExtra(e.target.value)}
      />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {session === null ? (
        <div className="space-y-2 rounded-md bg-muted p-3 text-sm">
          <p>{SIGN_IN_TEXT[lang].message}</p>
          <Button type="button" variant="outline" size="sm" asChild>
            <Link to="/hyr">{SIGN_IN_TEXT[lang].action}</Link>
          </Button>
        </div>
      ) : (
        <Button type="button" variant="outline" onClick={run} disabled={busy || session === undefined}>
          <Sparkles className="h-4 w-4" /> {busy ? tx.busy : tx.create}
        </Button>
      )}
    </div>
  );
}
