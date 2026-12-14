import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ListChecks, Palette, Send, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n, type Lang } from "@/lib/i18n";
import { homepageTutorialQueryOptions } from "@/lib/homepage-tutorial.queries";
import type { HomepageTutorialContent } from "@/lib/homepage-tutorial";

const tutorialIcons = [Palette, ListChecks, Eye, Send];

export function HomepageTutorialView({
  content,
  imageUrls,
  lang,
}: {
  content: HomepageTutorialContent;
  imageUrls: Record<string, string>;
  lang: Lang;
}) {
  return (
    <section id="si-te-krijoni-ftesen" className="home-section homepage-tutorial-section" aria-labelledby="homepage-tutorial-title">
      <div className="home-container">
        <div className="section-heading">
          <h2 id="homepage-tutorial-title" className="font-display">{content.title[lang]}</h2>
          <p>{content.subtitle[lang]}</p>
        </div>
        <ol className="homepage-tutorial-grid">
          {content.steps.map((step, index) => {
            const Icon = tutorialIcons[index % tutorialIcons.length] ?? Palette;
            const imageUrl = step.imagePath ? imageUrls[step.imagePath] : undefined;
            const text = step.text[lang];
            return (
              <li key={step.id} className="homepage-tutorial-card">
                <div className="homepage-tutorial-image">
                  {imageUrl ? (
                    <img src={imageUrl} alt={text.title} loading="lazy" decoding="async" />
                  ) : (
                    <div className="homepage-tutorial-placeholder" aria-hidden="true">
                      <Icon />
                    </div>
                  )}
                  <span className="homepage-tutorial-number font-display">{String(index + 1).padStart(2, "0")}</span>
                </div>
                <div className="homepage-tutorial-copy">
                  <h3 className="font-display">{text.title}</h3>
                  <p>{text.description}</p>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="homepage-tutorial-action">
          <Button asChild size="lg" className="home-cta">
            <Link to="/krijo">
              {content.button[lang]} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

export function HomepageTutorialSection() {
  const { lang } = useI18n();
  const { data } = useSuspenseQuery(homepageTutorialQueryOptions);
  if (!data?.enabled) return null;
  return <HomepageTutorialView content={data.content} imageUrls={data.imageUrls} lang={lang} />;
}
