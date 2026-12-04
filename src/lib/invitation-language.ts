import { z } from "zod";
import type { Lang } from "@/lib/i18n";

export const invitationLanguageSchema = z.enum(["sq", "sr", "tr", "en"]).default("sq");
export function invitationLanguage(value: unknown): Lang {
  return value === "sr" || value === "tr" || value === "en" ? value : "sq";
}
export const LANGUAGE_NAMES: Record<Lang, string> = { sq: "Shqip", sr: "Srpski (Latinica)", tr: "Türkçe", en: "English" };
