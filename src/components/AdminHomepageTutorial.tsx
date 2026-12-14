import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { HomepageTutorialView } from "@/components/HomepageTutorial";
import { checkCoverFile, fileToBase64 } from "@/components/CoverPhotoEditor";
import type { Lang } from "@/lib/i18n";
import {
  moveTutorialStep,
  type HomepageTutorialContent,
  type HomepageTutorialStep,
} from "@/lib/homepage-tutorial";
import {
  getAdminHomepageTutorial,
  saveAdminHomepageTutorial,
  uploadAdminHomepageTutorialImage,
} from "@/lib/homepage-tutorial.functions";

const languageOptions: { code: Lang; label: string }[] = [
  { code: "sq", label: "Shqip" },
  { code: "sr", label: "Srpski" },
  { code: "tr", label: "Türkçe" },
  { code: "en", label: "English" },
];

type AdminTutorial = Awaited<ReturnType<typeof getAdminHomepageTutorial>>;

function emptyStep(): HomepageTutorialStep {
  return {
    id: crypto.randomUUID(),
    imagePath: null,
    text: {
      sq: { title: "", description: "" },
      sr: { title: "", description: "" },
      tr: { title: "", description: "" },
      en: { title: "", description: "" },
    },
  };
}

function TutorialEditor({ credential, initial }: { credential: string; initial: AdminTutorial }) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveAdminHomepageTutorial);
  const upload = useServerFn(uploadAdminHomepageTutorialImage);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [content, setContent] = useState<HomepageTutorialContent>(initial.content);
  const [imageUrls, setImageUrls] = useState(initial.imageUrls);
  const [lang, setLang] = useState<Lang>("sq");
  const [uploading, setUploading] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function updateSection(field: "title" | "subtitle" | "button", value: string) {
    setContent((current) => ({
      ...current,
      [field]: { ...current[field], [lang]: value },
    }));
  }

  function updateStep(stepId: string, field: "title" | "description", value: string) {
    setContent((current) => ({
      ...current,
      steps: current.steps.map((step) =>
        step.id === stepId
          ? { ...step, text: { ...step.text, [lang]: { ...step.text[lang], [field]: value } } }
          : step,
      ),
    }));
  }

  function setStepImage(stepId: string, path: string | null, url?: string) {
    setContent((current) => ({
      ...current,
      steps: current.steps.map((step) => (step.id === stepId ? { ...step, imagePath: path } : step)),
    }));
    if (path && url) setImageUrls((current) => ({ ...current, [path]: url }));
  }

  async function onFile(stepId: string, file: File) {
    const invalid = checkCoverFile(file);
    if (invalid) {
      toast.error(invalid);
      return;
    }
    setUploading(stepId);
    try {
      const base64 = await fileToBase64(file);
      const result = await upload({ data: { key: credential, base64 } });
      setStepImage(stepId, result.path, result.url);
      toast.success("Fotoja u ngarkua. Ruani ndryshimet për ta publikuar.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Fotoja nuk u ngarkua.");
    } finally {
      setUploading(null);
    }
  }

  async function onSave() {
    const sectionComplete = languageOptions.every(({ code }) =>
      [content.title[code], content.subtitle[code], content.button[code]].every((value) => value.trim()),
    );
    const stepsComplete = content.steps.every((step) =>
      languageOptions.every(({ code }) => step.text[code].title.trim() && step.text[code].description.trim()),
    );
    if (!sectionComplete || !stepsComplete) {
      toast.error("Plotësoni titullin, përshkrimet dhe tekstin e butonit në të katër gjuhët.");
      return;
    }
    setSaving(true);
    try {
      const saved = await save({ data: { key: credential, enabled, content } });
      setEnabled(saved.enabled);
      setContent(saved.content);
      setImageUrls(saved.imageUrls);
      await queryClient.invalidateQueries({ queryKey: ["homepage-tutorial"] });
      toast.success("Seksioni u ruajt dhe u përditësua në faqen kryesore.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Ndryshimet nuk u ruajtën.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-6 space-y-6" aria-labelledby="tutorial-admin-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="tutorial-admin-title" className="font-display text-2xl">Si të krijoni ftesën tuaj</h2>
          <p className="mt-1 text-sm text-muted-foreground">Menaxhoni seksionin e ri të faqes kryesore pa ndryshuar ftesat ose dizajnet.</p>
        </div>
        <Button variant={enabled ? "default" : "outline"} onClick={() => setEnabled((value) => !value)}>
          {enabled ? "Aktive — çaktivizo" : "Jo aktive — aktivizo"}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Gjuha e redaktimit">
        {languageOptions.map((language) => (
          <Button key={language.code} size="sm" variant={lang === language.code ? "default" : "outline"} onClick={() => setLang(language.code)}>
            {language.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-4 rounded-lg border bg-card p-4">
        <div className="grid gap-2">
          <Label htmlFor="tutorial-section-title">Titulli i seksionit ({lang.toUpperCase()})</Label>
          <Input id="tutorial-section-title" value={content.title[lang]} maxLength={160} onChange={(event) => updateSection("title", event.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="tutorial-section-subtitle">Nëntitulli ({lang.toUpperCase()})</Label>
          <Textarea id="tutorial-section-subtitle" value={content.subtitle[lang]} maxLength={400} onChange={(event) => updateSection("subtitle", event.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="tutorial-section-button">Teksti i butonit ({lang.toUpperCase()})</Label>
          <Input id="tutorial-section-button" value={content.button[lang]} maxLength={160} onChange={(event) => updateSection("button", event.target.value)} />
        </div>
      </div>

      <div className="space-y-4">
        {content.steps.map((step, index) => {
          const imageUrl = step.imagePath ? imageUrls[step.imagePath] : undefined;
          return (
            <article key={step.id} className="rounded-lg border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xl">Hapi {index + 1}</h3>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" aria-label={`Zhvendos hapin ${index + 1} lart`} disabled={index === 0} onClick={() => setContent((current) => moveTutorialStep(current, step.id, -1))}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="outline" aria-label={`Zhvendos hapin ${index + 1} poshtë`} disabled={index === content.steps.length - 1} onClick={() => setContent((current) => moveTutorialStep(current, step.id, 1))}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="outline" className="text-destructive" disabled={content.steps.length === 1}><Trash2 className="h-4 w-4" />Fshij hapin</Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Të fshihet ky hap?</AlertDialogTitle>
                        <AlertDialogDescription>Hapi hiqet nga parapamja. Ruajtja e ndryshimeve e heq atë nga faqja kryesore dhe fshin foton e papërdorur.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Anulo</AlertDialogCancel>
                        <AlertDialogAction onClick={() => setContent((current) => ({ ...current, steps: current.steps.filter((item) => item.id !== step.id) }))}>Fshij hapin</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
              <div className="mt-4 grid gap-5 md:grid-cols-[240px_1fr]">
                <div>
                  <div className="homepage-tutorial-admin-image">
                    {imageUrl ? <img src={imageUrl} alt={`Parapamja e hapit ${index + 1}`} /> : <ImagePlus aria-hidden="true" />}
                    {uploading === step.id && <Loader2 className="animate-spin" aria-label="Duke ngarkuar" />}
                  </div>
                  <input
                    id={`tutorial-image-${step.id}`}
                    className="sr-only"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void onFile(step.id, file);
                    }}
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" disabled={uploading !== null} onClick={() => document.getElementById(`tutorial-image-${step.id}`)?.click()}>
                      {imageUrl ? "Zëvendëso foton" : "Ngarko foton"}
                    </Button>
                    {step.imagePath && <Button size="sm" variant="ghost" disabled={uploading !== null} onClick={() => setStepImage(step.id, null)}>Hiq foton</Button>}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">JPEG, PNG ose WebP · deri 6 MB</p>
                </div>
                <div className="grid content-start gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor={`tutorial-step-title-${step.id}`}>Titulli i hapit ({lang.toUpperCase()})</Label>
                    <Input id={`tutorial-step-title-${step.id}`} value={step.text[lang].title} maxLength={120} onChange={(event) => updateStep(step.id, "title", event.target.value)} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor={`tutorial-step-description-${step.id}`}>Përshkrimi i hapit ({lang.toUpperCase()})</Label>
                    <Textarea id={`tutorial-step-description-${step.id}`} value={step.text[lang].description} maxLength={400} onChange={(event) => updateStep(step.id, "description", event.target.value)} />
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <Button variant="outline" disabled={content.steps.length >= 8} onClick={() => setContent((current) => ({ ...current, steps: [...current.steps, emptyStep()] }))}>
        <Plus className="h-4 w-4" />Shto hap
      </Button>

      <div>
        <h3 className="font-display text-xl">Parapamje e drejtpërdrejtë</h3>
        <p className="mt-1 text-sm text-muted-foreground">Parapamja përdor gjuhën që keni zgjedhur për redaktim. Ndryshimet shfaqen publikisht vetëm pas ruajtjes.</p>
        <div className="home-page mt-3 overflow-hidden rounded-lg border">
          <HomepageTutorialView content={content} imageUrls={imageUrls} lang={lang} />
        </div>
      </div>

      <Button size="lg" disabled={saving || uploading !== null} onClick={() => void onSave()}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{saving ? "Duke ruajtur…" : "Ruaj ndryshimet"}
      </Button>
    </section>
  );
}

export function AdminHomepageTutorial({ credential }: { credential: string }) {
  const load = useServerFn(getAdminHomepageTutorial);
  const query = useQuery({
    queryKey: ["admin-homepage-tutorial", credential],
    queryFn: () => load({ data: { key: credential } }),
    staleTime: 0,
    gcTime: 0,
  });
  if (query.isPending) return <p role="status" className="mt-6">Duke ngarkuar seksionin…</p>;
  if (query.isError) return <div role="alert" className="mt-6"><p>{query.error.message}</p><Button onClick={() => query.refetch()}>Provo përsëri</Button></div>;
  return <TutorialEditor key={query.data.updated_at} credential={credential} initial={query.data} />;
}
