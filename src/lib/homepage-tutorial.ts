import { z } from "zod";
import type { Lang } from "@/lib/i18n";

export const HOMEPAGE_TUTORIAL_BUCKET = "homepage-content";
export const HOMEPAGE_TUTORIAL_IMAGE_MAX = 6 * 1024 * 1024;

const translatedTextSchema = z.object({
  sq: z.string().trim().min(1).max(160),
  sr: z.string().trim().min(1).max(160),
  tr: z.string().trim().min(1).max(160),
  en: z.string().trim().min(1).max(160),
});

const translatedDescriptionSchema = z.object({
  sq: z.string().trim().min(1).max(400),
  sr: z.string().trim().min(1).max(400),
  tr: z.string().trim().min(1).max(400),
  en: z.string().trim().min(1).max(400),
});

export const homepageTutorialImagePathSchema = z
  .string()
  .regex(/^steps\/[0-9a-f-]{36}\.(?:jpeg|png|webp)$/, "Invalid tutorial image path");

export const homepageTutorialStepSchema = z.object({
  id: z.string().uuid(),
  imagePath: homepageTutorialImagePathSchema.nullable(),
  text: z.object({
    sq: z.object({ title: z.string().trim().min(1).max(120), description: z.string().trim().min(1).max(400) }),
    sr: z.object({ title: z.string().trim().min(1).max(120), description: z.string().trim().min(1).max(400) }),
    tr: z.object({ title: z.string().trim().min(1).max(120), description: z.string().trim().min(1).max(400) }),
    en: z.object({ title: z.string().trim().min(1).max(120), description: z.string().trim().min(1).max(400) }),
  }),
});

export const homepageTutorialContentSchema = z
  .object({
    title: translatedTextSchema,
    subtitle: translatedDescriptionSchema,
    button: translatedTextSchema,
    steps: z.array(homepageTutorialStepSchema).min(1).max(8),
  })
  .refine((content) => new Set(content.steps.map((step) => step.id)).size === content.steps.length, {
    message: "Step IDs must be unique",
  });

export type HomepageTutorialContent = z.infer<typeof homepageTutorialContentSchema>;
export type HomepageTutorialStep = z.infer<typeof homepageTutorialStepSchema>;
export type HomepageTutorialData = {
  enabled: boolean;
  content: HomepageTutorialContent;
  imageUrls: Record<string, string>;
  updated_at?: string;
};

export function moveTutorialStep(
  content: HomepageTutorialContent,
  stepId: string,
  direction: -1 | 1,
): HomepageTutorialContent {
  const index = content.steps.findIndex((step) => step.id === stepId);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= content.steps.length) return content;
  const steps = [...content.steps];
  const [step] = steps.splice(index, 1);
  if (!step) return content;
  steps.splice(target, 0, step);
  return { ...content, steps };
}

export function localizedTutorialText<T>(translations: Record<Lang, T>, lang: Lang): T {
  return translations[lang] ?? translations.sq;
}
