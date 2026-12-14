import { describe, expect, it } from "vitest";
import {
  homepageTutorialContentSchema,
  homepageTutorialImagePathSchema,
  localizedTutorialText,
  moveTutorialStep,
  type HomepageTutorialContent,
  type HomepageTutorialStep,
} from "@/lib/homepage-tutorial";

function step(id: string, title: string): HomepageTutorialStep {
  return {
    id,
    imagePath: null,
    text: {
      sq: { title: `${title} SQ`, description: "Përshkrimi" },
      sr: { title: `${title} SR`, description: "Opis" },
      tr: { title: `${title} TR`, description: "Açıklama" },
      en: { title: `${title} EN`, description: "Description" },
    },
  };
}

const first = "10000000-0000-4000-8000-000000000001";
const second = "10000000-0000-4000-8000-000000000002";
const third = "10000000-0000-4000-8000-000000000003";
const fourth = "10000000-0000-4000-8000-000000000004";
const content: HomepageTutorialContent = {
  title: { sq: "Si të krijoni", sr: "Kako da napravite", tr: "Nasıl oluşturulur", en: "How to Create Your Invitation" },
  subtitle: { sq: "Katër hapa", sr: "Četiri koraka", tr: "Dört adım", en: "Four steps" },
  button: { sq: "Krijo", sr: "Napravi", tr: "Oluştur", en: "Create your invitation" },
  steps: [step(first, "One"), step(second, "Two"), step(third, "Three"), step(fourth, "Four")],
};

describe("homepage tutorial content", () => {
  it("keeps all four manageable steps and localized visitor text", () => {
    const parsed = homepageTutorialContentSchema.parse(content);
    expect(parsed.steps).toHaveLength(4);
    expect(localizedTutorialText(parsed.title, "sq")).toBe("Si të krijoni");
    expect(localizedTutorialText(parsed.title, "sr")).toBe("Kako da napravite");
    expect(localizedTutorialText(parsed.title, "tr")).toBe("Nasıl oluşturulur");
    expect(localizedTutorialText(parsed.title, "en")).toBe("How to Create Your Invitation");
  });

  it("reorders steps without duplicating or losing them", () => {
    const moved = moveTutorialStep(content, third, -1);
    expect(moved.steps.map((item) => item.id)).toEqual([first, third, second, fourth]);
    expect(moveTutorialStep(content, first, -1)).toBe(content);
    expect(moveTutorialStep(content, fourth, 1)).toBe(content);
  });

  it("accepts only private tutorial image paths owned by the upload handler", () => {
    expect(homepageTutorialImagePathSchema.safeParse(`steps/${first}.jpeg`).success).toBe(true);
    expect(homepageTutorialImagePathSchema.safeParse("../private/customer-photo.jpg").success).toBe(false);
    expect(homepageTutorialImagePathSchema.safeParse(`steps/${first}.svg`).success).toBe(false);
  });
});
