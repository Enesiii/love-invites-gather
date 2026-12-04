import { invitationLanguage } from "@/lib/invitation-language";
import { invitationTexts } from "@/lib/invitation-text";

export function invitationReminder(inv: { language?: string | null; category?: string; partner_one: string; partner_two: string }, kind: "10d" | "3d") {
  const lang = invitationLanguage(inv.language);
  const text = invitationTexts[lang];
  const category = inv.category === "kanagjegji" ? text.calendar.kana : inv.category === "syneti" ? text.calendar.syneti : text.calendar.wedding;
  const event = `${category} ${[inv.partner_one, inv.partner_two].filter(Boolean).join(" & ")}`;
  const days = kind === "10d" ? 10 : 3;
  const remaining = { sq: `Edhe ${days} ditë`, sr: `Još ${days} dana`, tr: `${days} gün kaldı`, en: `${days} days to go` }[lang];
  return { title: `${remaining}! 💍`, body: `${event}. ${text.thanks}` };
}
