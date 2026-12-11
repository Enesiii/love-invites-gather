import type { Lang } from "@/lib/i18n";
import { invitationUrl } from "@/lib/invitation-url";

export type RsvpSource = "main" | "couple";
export const rsvpSourceLabel = (source: string) => source === "couple" ? "Pozivnica za par" : "Glavna pozivnica";
export const coupleInvitationUrl = (path: string) => `${invitationUrl(path)}?couple=1`;
export const coupleInvitationTexts: Record<Lang, { message: string; invalidCount: string }> = {
  sq: {
    message: "❤️ Kjo ftesë është e rezervuar për ju dhe bashkëshortin/bashkëshorten tuaj. Me kënaqësi ju presim të festojmë së bashku! Ftesa është e vlefshme vetëm për 2 persona.",
    invalidCount: "Ju lutemi zgjidhni 1 ose 2 persona. Kjo ftesë është e vlefshme për maksimum 2 persona.",
  },
  sr: {
    message: "❤️ Ovaj poziv je namenjen vama i vašem supružniku. Radujemo se što ćemo ovaj poseban dan proslaviti zajedno! Poziv važi za najviše 2 osobe.",
    invalidCount: "Molimo izaberite 1 ili 2 osobe. Poziv važi za najviše 2 osobe.",
  },
  tr: {
    message: "❤️ Bu davet, sizin ve eşiniz için ayrılmıştır. Bu özel günü birlikte kutlamaktan mutluluk duyarız! Davet yalnızca 2 kişi için geçerlidir.",
    invalidCount: "Lütfen 1 veya 2 kişi seçin. Bu davet en fazla 2 kişi için geçerlidir.",
  },
  en: {
    message: "❤️ This invitation is reserved for you and your spouse/partner. We look forward to celebrating this special day together! This invitation is valid for a maximum of 2 people.",
    invalidCount: "Please choose 1 or 2 people. This invitation is valid for a maximum of 2 people.",
  },
};
export const validCoupleCount = (count: number) => Number.isInteger(count) && count >= 1 && count <= 2;