import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Heart,
  Link2,
  ListChecks,
  Mail,
  Music2,
  Palette,
  Smartphone,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { HomePricing } from "@/components/HomePricing";
import { useI18n } from "@/lib/i18n";
import { PRICING } from "@/lib/site-config";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { HomeNavigation } from "@/components/HomeNavigation";
import { WhatsAppContact } from "@/components/WhatsAppContact";
import { HomeGallery } from "@/components/HomeGallery";
import { useKanaText } from "@/lib/kanagjegji-i18n";
import { useSynetiText } from "@/lib/syneti-i18n";
import stationery from "@/assets/home-stationery.webp";
import heroBackground from "@/assets/golden-roses-hero.png.asset.json";
import { HomepageTutorialSection } from "@/components/HomepageTutorial";
import { homepageTutorialQueryOptions } from "@/lib/homepage-tutorial.queries";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(homepageTutorialQueryOptions),
  head: () => ({
    meta: [
      { title: "Ftesa Jonë — ftesa dixhitale elegante në Kosovë" },
      {
        name: "description",
        content:
          "Zbuloni ftesa dasme elegante, hapje zarfi me animacion dhe RSVP online. Krijoni ftesën tuaj dhe ndajeni me më të dashurit në Kosovë dhe kudo.",
      },
      { property: "og:title", content: "Ftesa Jonë — një fillim i bukur për ditën tuaj" },
      {
        property: "og:description",
        content:
          "Ftesa dixhitale me elegancë, muzikë dhe RSVP. Zgjidhni stilin që tregon historinë tuaj.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "manifest", href: "/manifest.webmanifest" }],
  }),
  component: Index,
});

const stepIcons = [Palette, ListChecks, Link2, Users];
const promiseIcons = [Mail, Users, Music2, Smartphone];

function Index() {
  const { t, lang } = useI18n();
  const { k } = useKanaText();
  const { s } = useSynetiText();
  useEffect(() => {
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = "sq";
    };
  }, [lang]);
  function scrollToCollection() {
    document.getElementById("koleksioni")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  return (
    <div className="home-page">
      <img
        src={heroBackground.url}
        width={1683}
        height={931}
        fetchPriority="high"
        decoding="async"
        alt=""
        aria-hidden="true"
        className="home-page-background"
      />
      <HomeNavigation />
      <main id="main" tabIndex={-1}>
        <section className="home-hero">
          <img
            src={stationery}
            width={1536}
            height={1024}
            fetchPriority="high"
            decoding="async"
            alt={t.hero.alt}
            className="home-hero-image"
          />
          <div className="home-container hero-content">
            <p className="home-eyebrow hero-eyebrow">
              <span /> {t.hero.eyebrow}
            </p>
            <h1 className="font-display">
              {t.hero.title}
              <span>
                {t.hero.line} <em>{t.hero.lineEm}</em>
              </span>
            </h1>
            <p className="hero-description">{t.hero.desc}</p>
            <div className="hero-actions">
              <Button asChild size="lg" className="home-cta">
                <Link to="/krijo">
                  {t.hero.cta} <ArrowUpRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="home-secondary">
                <Link to="/preview/$style" params={{ style: "rose" }}>
                  {t.hero.see} <Heart className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <p className="hero-note">
              <Check className="h-3.5 w-3.5" aria-hidden="true" /> {t.hero.note}
            </p>
          </div>
          <div className="hero-invitation-copy" aria-hidden="true">
            <Heart className="h-5 w-5 fill-primary text-primary" />
            <span>{t.hero.invite}</span>
            <p className="font-display">
              Enes{"\u00a0"}<em>&</em>{"\u00a0"}Selma
            </p>
            <span>{t.hero.date}</span>
          </div>
        </section>
        <div className="home-promise">
          <div className="home-container">
            {t.promise.map((text, i) => {
              const Icon = promiseIcons[i] ?? Mail;
              return (
                <span key={text}>
                  <Icon aria-hidden="true" /> {text}
                </span>
              );
            })}
          </div>
        </div>
        <section id="kategorite" className="home-section categories-section" aria-labelledby="categories-title">
          <div className="home-container">
            <div className="section-heading">
              <p className="home-eyebrow">{k.home.eyebrow}</p>
              <h2 id="categories-title" className="font-display">
                {k.home.title}
              </h2>
              <p>{k.home.desc}</p>
            </div>
            <div className="category-grid">
              <a
                href="#koleksioni"
                className="category-card"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToCollection();
                }}
              >
                <Heart className="category-icon" aria-hidden="true" />
                <h3 className="font-display">{k.home.weddingTitle}</h3>
                <p>{k.home.weddingDesc}</p>
                <span className="category-cta">
                  {k.home.weddingCta} <ArrowUpRight className="h-4 w-4" />
                </span>
              </a>
              <Link to="/kanagjegji" className="category-card category-card-kana">
                <Sparkles className="category-icon" aria-hidden="true" />
                <h3 className="font-display">{k.home.kanaTitle}</h3>
                <p>{k.home.kanaDesc}</p>
                <span className="category-cta">
                  {k.home.kanaCta} <ArrowUpRight className="h-4 w-4" />
                </span>
              </Link>
              <Link to="/syneti" className="category-card category-card-syneti">
                <span className="category-badge">{s.home.badge}</span>
                <Star className="category-icon" aria-hidden="true" />
                <h3 className="font-display">{s.home.synetiTitle}</h3>
                <p>{s.home.synetiDesc}</p>
                <span className="category-cta">
                  {s.home.synetiCta} <ArrowUpRight className="h-4 w-4" />
                </span>
              </Link>
            </div>
          </div>
        </section>
        <section id="koleksioni" className="home-section collection-section">
          <div className="home-container">
            <div className="section-heading">
              <p className="home-eyebrow">{t.collection.eyebrow}</p>
              <h2 className="font-display">
                {t.collection.title} <em>{t.collection.em}</em>
              </h2>
              <p>{t.collection.desc}</p>
            </div>
            <HomeGallery />
            <div className="collection-bottom">
              <span>{t.collection.bottom}</span>
              <Button variant="ghost" onClick={scrollToCollection}>
                {t.collection.find} <ArrowUpRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </section>
        <section id="premium" className="home-section premium-section">
          <div className="home-container">
            <div className="section-heading">
              <p className="home-eyebrow">{t.premium.eyebrow}</p>
              <h2 className="font-display">
                {t.premium.title} <em>{t.premium.em}</em>
              </h2>
              <p>
                {t.premium.desc} <strong className="premium-price-tag">{PRICING.currency}{PRICING.packages.find((p) => p.id === "premium")?.price} {t.premium.per}</strong>
              </p>
            </div>
            <HomeGallery premium />
          </div>
        </section>
        <section id="si-funksionon" className="home-section how-section">
          <div className="home-container">
            <div className="section-heading">
              <p className="home-eyebrow">{t.how.eyebrow}</p>
              <h2 className="font-display">
                {t.how.title} <em>{t.how.em}</em>
              </h2>
              <p>{t.how.desc}</p>
            </div>
            <div className="home-steps">
              {t.how.steps.map(([title, text], i) => {
                const Icon = stepIcons[i] ?? Palette;
                return (
                  <div key={title} className="home-step">
                    <div className="step-top">
                      <span className="step-icon">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="step-line" />
                    </div>
                    <span className="step-number font-display">0{i + 1}</span>
                    <h3 className="font-display">{title}</h3>
                    <p>{text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
        <section className="home-section home-comparison">
          <div className="home-container comparison-layout">
            <div className="comparison-copy">
              <p className="home-eyebrow">{t.compare.eyebrow}</p>
              <h2 className="font-display">
                {t.compare.title}
                <br />
                <em>{t.compare.em}</em>
              </h2>
              <p>{t.compare.desc}</p>
            </div>
            <div className="comparison-list">
              <h3 className="font-display">
                <Sparkles className="h-5 w-5" aria-hidden="true" /> {t.compare.listTitle}
              </h3>
              {t.compare.items.map((text) => (
                <p key={text}>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {text}
                </p>
              ))}
              <Button asChild className="comparison-button" variant="outline">
                <Link to="/krijo">
                  {t.compare.cta} <ArrowUpRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
        <HomePricing />
        <HomepageTutorialSection />
        <section id="pyetje" className="home-section faq-section">
          <div className="home-container faq-layout">
            <div>
              <p className="home-eyebrow">{t.faq.eyebrow}</p>
              <h2 className="font-display">
                {t.faq.title}
                <br />
                <em>{t.faq.em}</em>
              </h2>
              <p>{t.faq.desc}</p>
            </div>
            <Accordion type="single" collapsible className="home-faq">
              {t.faq.items.map(([q, a], i) => (
                <AccordionItem key={i} value={`faq-${i}`}>
                  <AccordionTrigger>{q}</AccordionTrigger>
                  <AccordionContent>{a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>
        <section className="home-final">
          <div className="home-container">
            <Heart className="mx-auto h-6 w-6 text-primary" strokeWidth={1} aria-hidden="true" />
            <h2 className="font-display">
              {t.final.title} <em>{t.final.em}</em>
            </h2>
            <p>{t.final.desc}</p>
            <Button asChild size="lg" className="home-cta">
              <Link to="/krijo">
                {t.final.cta} <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>
      </main>
      <footer className="home-footer home-container">
        <Link to="/" className="home-brand font-display">
          <img src="/logo-fj.png" alt="" aria-hidden="true" width="16" height="16" className="h-4 w-4 rounded-full" /> Ftesa Jonë.
        </Link>
        <span>{t.footer.tagline}</span>
        <Button
          variant="ghost"
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "instant"
                : "smooth",
            })
          }
        >
          {t.footer.top} <ArrowDown className="h-4 w-4 rotate-180" />
        </Button>
      </footer>
      <WhatsAppContact />
    </div>
  );
}
