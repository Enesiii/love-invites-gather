import { csvCell } from "@/lib/csv";
import { OwnerNotifications } from "@/components/OwnerNotifications";
import { DashboardLanguage, dt, useDt } from "@/lib/dashboard-i18n";
import { categoryInvitationDate } from "@/lib/category-invitation-date";
import { invitationUrl } from "@/lib/invitation-url";
import { coupleInvitationUrl, rsvpSourceLabel } from "@/lib/couple-invitation";
import { PublicInvitationLink } from "@/components/PublicInvitationLink";
import { LANGUAGE_NAMES, invitationLanguage } from "@/lib/invitation-language";
import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { InvitationCard } from "@/components/InvitationCard";
import { invitationTexts } from "@/lib/invitation-text";
import {
  Ban,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  LayoutGrid,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Trash2,
  UserCheck,
  UserMinus,
  UserX,
  Users,
  X,
  PanelLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDateTime } from "@/lib/format-date";
import {
  deleteGuest,
  getManageData,
  setApproval,
  setExpectedGuests,
  setInvitationClosed,
  setRsvpOneTime,
} from "@/lib/invitations.functions";
import { GuestDialog } from "@/components/GuestDialog";
import { EditEventDialog } from "@/components/EditEventDialog";
import { SaveToAccount } from "@/components/SaveToAccount";
import { PremiumCoverPanel } from "@/components/PremiumCoverPanel";
import { InvitationQrPanel } from "@/components/InvitationQrPanel";
import { isPremiumTheme, type ThemeId } from "@/lib/themes";

export const Route = createFileRoute("/menaxho/$token")({
  staticData: { sitemap: false },
  loader: async ({ params }) => {
    const d = await getManageData({ data: { token: params.token } });
    if (!d) throw notFound();
    return d;
  },
  head: ({ loaderData, params }) => ({
    links: [{ rel: "manifest", href: `/api/public/panel-manifest/${params.token}` }],
    meta: [
      { title: dt(invitationLanguage(loaderData?.invitation.language), "Paneli i ftesës — Ftesa Jonë") },
      { name: "description", content: "Menaxhoni RSVP-të dhe mysafirët e ftesës." },
      { property: "og:title", content: "Paneli i ftesës" },
      { property: "og:description", content: "RSVP-të dhe mysafirët në një vend." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Manage,
});

type Filter = "all" | "pending" | "approved" | "rejected";
type Row = ReturnType<typeof Route.useLoaderData>["rsvps"][number];

const statusOf = (r: Row): Exclude<Filter, "all"> =>
  !r.attending || r.approval === "rejected"
    ? "rejected"
    : r.approval === "approved"
      ? "approved"
      : "pending";

function Badge({ r }: { r: Row }) {
  const t = useDt();
  const s = statusOf(r);
  const cls =
    s === "pending"
      ? "border-warning/30 bg-warning-soft text-warning"
      : s === "approved"
        ? "border-success/30 bg-success/10 text-success"
        : "border-destructive/30 bg-destructive/10 text-destructive";
  const label =
    s === "pending"
      ? t("Në pritje të konfirmimit")
      : s === "approved"
        ? t("E aprovuar")
        : r.attending
          ? t("E refuzuar")
          : t("Nuk mund të vijë");
  const Icon = s === "pending" ? Clock : s === "approved" ? Check : X;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${cls}`}
    >
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

function Manage() {
  const d = Route.useLoaderData();
  const router = useRouter();
  const { token } = Route.useParams();
  const inv = d.invitation;
  const L = invitationLanguage(inv.language);
  const t = (s: string, v?: Record<string, string | number>) => dt(L, s, v);
  const isSingle = inv.category === "kanagjegji" || inv.category === "syneti";
  const categoryLabel = t(inv.category === "kanagjegji" ? "Kanagjegji" : inv.category === "syneti" ? "Syneti" : "Dasmë");
  const heading = isSingle ? categoryLabel : t("Dasma jonë");
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const remove = useServerFn(deleteGuest);
  const approve = useServerFn(setApproval);
  const saveExpected = useServerFn(setExpectedGuests);
  const toggleClosed = useServerFn(setInvitationClosed);
  const saveOneTime = useServerFn(setRsvpOneTime);
  const [oneTimeBusy, setOneTimeBusy] = useState(false);
  const isClosed = !!inv.closed_at;
  const onToggleClosed = async () => {
    const next = !isClosed;
    if (
      next &&
      !window.confirm(
        t("Ta ndërpresim ftesën? Mysafirët nuk do të mund të përgjigjen. Mund ta riaktivizoni kur të doni."),
      )
    )
      return;
    try {
      await toggleClosed({ data: { token, closed: next } });
      toast.success(next ? t("Ftesa u ndërpre.") : t("Ftesa u riaktivizua."));
      refresh();
    } catch {
      toast.error(t("Nuk u ndryshua. Provoni përsëri."));
    }
  };
  const refresh = () => router.invalidate();
  const [pdfBusy, setPdfBusy] = useState(false);
  const captureRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pdfBusy) return;
    let cancelled = false;
    (async () => {
      try {
        const node = captureRef.current;
        if (!node) throw new Error("capture node missing");
        const { captureInvitationPdf } = await import("@/lib/invitation-capture");
        const blob = await captureInvitationPdf(node);
        if (cancelled) return;
        const names = `${inv.partner_one}-${inv.partner_two}`
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-zA-Z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `ftesa-${names || "dasme"}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30_000);
      } catch (e) {
        console.error("PDF failed", e);
        toast.error(t("Ftesa nuk u shkarkua. Provoni përsëri."));
      } finally {
        if (!cancelled) setPdfBusy(false);
      }
    })();
    return () => { cancelled = true; };
  }, [pdfBusy]); // eslint-disable-line react-hooks/exhaustive-deps
  const downloadInvitation = () => setPdfBusy(true);

  const link = inv.canonical_path ? invitationUrl(inv.canonical_path) : "";

  const sum = (rows: Row[]) => rows.reduce((s, r) => s + Math.max(r.guest_count, 1), 0);
  const by = (f: Exclude<Filter, "all">) => d.rsvps.filter((r) => statusOf(r) === f);
  const approved = by("approved");
  const pending = by("pending");
  const rejectedByCouple = d.rsvps.filter((r) => r.attending && r.approval === "rejected");
  const declined = d.rsvps.filter((r) => !r.attending);

  // Mysafirë total vs të mbetur: totali i vendosur nga çifti minus personat
  // që vijnë (aprovuar + në pritje; refuzuar dhe "nuk vjen" nuk numërohen).
  const expected = inv.expected_guests;
  const comingPersons = d.rsvps
    .filter((r) => r.attending && r.approval !== "rejected")
    .reduce((s, r) => s + Math.max(r.guest_count, 1), 0);
  const remaining = expected != null ? Math.max(expected - comingPersons, 0) : null;
  const [expectedInput, setExpectedInput] = useState(
    expected != null ? String(expected) : "",
  );
  const saveExpectedCount = async () => {
    const n = Number(expectedInput);
    if (!Number.isInteger(n) || n < 0 || n > 2000) {
      toast.error(t("Shkruani një numër nga 0 deri 2000."));
      return;
    }
    try {
      await saveExpected({ data: { token, expected_guests: n } });
      toast.success(t("Numri u ruajt."));
      refresh();
    } catch {
      toast.error(t("Nuk u ruajt. Provoni përsëri."));
    }
  };

  const shown = d.rsvps.filter(
    (r) =>
      (filter === "all" || statusOf(r) === filter) &&
      r.guest_name.toLowerCase().includes(q.trim().toLowerCase()),
  );

  const act = async (id: string, approval: "pending" | "approved" | "rejected") => {
    try {
      await approve({ data: { token, id, approval } });
      refresh();
    } catch {
      toast.error(t("Nuk u ndryshua. Provoni përsëri."));
    }
  };
  const onDelete = async (id: string, name: string) => {
    if (!window.confirm(t("Ta heqim {name} nga lista?", { name }))) return;
    try {
      await remove({ data: { token, id } });
      toast.success(t("Mysafiri u hoq."));
      refresh();
    } catch {
      toast.error(t("Nuk u hoq. Provoni përsëri."));
    }
  };
  const share = async () => {
    const text = t(inv.category === "kanagjegji" || inv.category === "syneti" ? "Ju ftojmë në festën tonë 🎉 {link}" : "Ju ftojmë në dasmën tonë 💍 {link}", { link });
    if (navigator.share) {
      try {
        await navigator.share({ title, url: link });
        return;
      } catch {
        /* cancelled */
      }
    }
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    try {
      if (window.self !== window.top) {
        window.location.href = waUrl;
      } else {
        window.open(waUrl, "_blank", "noreferrer");
      }
    } catch {
      window.open(waUrl, "_blank", "noreferrer");
    }
  };
  const exportCsv = () => {
    const esc = csvCell;
    const label = { pending: t("Në pritje"), approved: t("E aprovuar"), rejected: t("Refuzuar") };
    const rows = [
      ["Emri", "Statusi", "Persona", "Mesazhi", "Data", "Ftesa"].map((h) => t(h)),
      ...shown.map((r) => [
        r.guest_name,
        label[statusOf(r)],
        String(r.attending ? r.guest_count : 0),
        r.note ?? "",
        formatDateTime(r.created_at),
        t(rsvpSourceLabel(r.source)),
      ]),
    ];
    const blob = new Blob(["\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${t("mysafiret")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const stats = [
    { label: t("Mysafirë të Aprovuar"), value: sum(approved), icon: UserCheck, cls: "text-success" },
    { label: t("Në pritje të konfirmimit"), value: sum(pending), icon: Clock, cls: "text-warning" },
    { label: t("E refuzuar"), value: rejectedByCouple.length, icon: UserX, cls: "text-destructive" },
    {
      label: t("Nuk mund të marrin pjesë"),
      value: declined.length,
      icon: UserMinus,
      cls: "text-muted-foreground",
    },
  ];
  const tabs: { key: Filter; label: string; count: number; icon: typeof Users }[] = [
    { key: "all", label: t("Të gjitha"), count: d.rsvps.length, icon: Users },
    { key: "pending", label: t("Në Pritje"), count: pending.length, icon: Clock },
    { key: "approved", label: t("E aprovuar"), count: approved.length, icon: UserCheck },
    { key: "rejected", label: t("Refuzuar"), count: by("rejected").length, icon: UserMinus },
  ];
  const title = inv.category === "kanagjegji" || inv.category === "syneti" ? inv.partner_one : `${inv.partner_one} ${invitationTexts[L].and} ${inv.partner_two}`;

  const nav = (
    <nav className="flex h-full flex-col">
      <Link to="/" className="flex items-center gap-2 px-4 py-5">
        <img src="/logo-fj.png" alt="" aria-hidden="true" width="32" height="32" className="h-8 w-8 rounded-full" />
        <span className="font-display text-lg">Ftesa Jonë</span>
      </Link>
      <p className="px-4 pb-2 text-xs text-muted-foreground">{t("Platformi")}</p>
      <ul className="space-y-0.5 px-2 text-sm">
        <li>
          <a
            href="#paneli"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-2 rounded-md bg-muted px-2 py-2 font-medium"
          >
            <LayoutGrid className="h-4 w-4" /> {t("Paneli")}
          </a>
        </li>
        <li>
          <Link
            to="/ngjarjet"
            className="flex items-center gap-2 rounded-md px-2 py-2 hover:bg-muted"
          >
            <CalendarDays className="h-4 w-4" /> {t("Ngjarjet e Mia")}
          </Link>
        </li>
        <li>
          <Link
            to="/krijo"
            className="flex items-center gap-2 rounded-md px-2 py-2 hover:bg-muted"
          >
            <Plus className="h-4 w-4" /> {t("Krijo Ngjarje")}
          </Link>
        </li>
      </ul>
      <div className="mt-auto flex items-center gap-2 border-t border-border p-4 text-sm">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs uppercase">
          {inv.partner_one.charAt(0)}
        </span>
        <span className="truncate">{inv.partner_one}</span>
      </div>
    </nav>
  );

  return (
    <DashboardLanguage lang={L}>
    <div className="flex min-h-screen bg-muted/40">
      {pdfBusy ? (
        <div aria-hidden="true" style={{ position: "fixed", left: -10000, top: 0, pointerEvents: "none" }}>
          <div ref={captureRef} data-testid="invitation-capture" style={{ width: 560 }}>
            <InvitationCard inv={inv} />
          </div>
        </div>
      ) : null}
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 border-r border-border bg-card md:block">
        {nav}
      </aside>
      {menuOpen ? (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setMenuOpen(false)}>
          <div className="absolute inset-0 bg-foreground/30" />
          <aside
            className="absolute inset-y-0 left-0 w-60 bg-card shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {nav}
          </aside>
        </div>
      ) : null}

      <div className="min-w-0 flex-1">
        <header className="flex items-center gap-2 border-b border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          <button
            aria-label={t("Hap menunë")}
            className="rounded p-1 hover:bg-muted"
            onClick={() => setMenuOpen(true)}
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <span className="hidden sm:inline">{t("Paneli")}</span>
          <ChevronRight className="hidden h-3.5 w-3.5 sm:inline" />
          <span className="hidden sm:inline">{t("Ngjarjet e Mia")}</span>
          <ChevronRight className="hidden h-3.5 w-3.5 sm:inline" />
          <span className="truncate text-foreground">{heading}</span>
        </header>

        <main id="paneli" className="space-y-5 p-4 pb-20 sm:p-6">
          <SaveToAccount token={token} />
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground sm:h-14 sm:w-14">
                <Sparkles className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-semibold sm:text-2xl">{heading}</h1>
                  <span className="rounded-full border border-border px-2 py-0.5 text-[11px]">
                    {categoryLabel}
                  </span>
                  <span className="rounded-full bg-success px-2 py-0.5 text-[11px] text-success-foreground">
                    {t("aktive")}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">{title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("Gjuha e ftesës")}: {LANGUAGE_NAMES[invitationLanguage(inv.language)]}</p>
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs capitalize text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {categoryInvitationDate(inv.event_date, L)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {inv.event_time}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {inv.venue}
                  </span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <EditEventDialog
                token={token}
                inv={inv}
                onSaved={refresh}
                trigger={
                  <Button size="sm" variant="outline">
                    <Pencil className="mr-1.5 h-4 w-4" /> {t("Ndrysho Ngjarjen")}
                  </Button>
                }
              />
              <Button asChild size="sm" variant="outline">
                <PublicInvitationLink path={inv.canonical_path} target="_blank">
                  <ExternalLink className="mr-1.5 h-4 w-4" /> {t("Parapamje")}
                </PublicInvitationLink>
              </Button>
              <Button size="sm" variant="outline" onClick={downloadInvitation} disabled={pdfBusy}>
                <Download className="mr-1.5 h-4 w-4" /> {pdfBusy ? t("Duke përgatitur…") : t("Shkarko ftesën")}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm">
                    <Share2 className="mr-1.5 h-4 w-4" /> {t("Ndaj")}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={share}>
                    <Share2 className="mr-2 h-4 w-4" /> {t("Ndaj ftesën")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      navigator.clipboard.writeText(link);
                      toast.success(t("Lidhja u kopjua."));
                    }}
                  >
                    <Copy className="mr-2 h-4 w-4" /> {t("Kopjo lidhjen")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={async () => {
                    try { await navigator.clipboard.writeText(coupleInvitationUrl(inv.canonical_path!)); toast.success(t("Lidhja për çift u kopjua.")); }
                    catch { toast.error(t("Lidhja nuk u kopjua. Provoni përsëri.")); }
                  }}>
                    <Copy className="mr-2 h-4 w-4" /> {t("Kopjo lidhje për Çift")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="rounded-xl border border-border bg-card p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground sm:text-sm">{s.label}</p>
                    <p className={`mt-1 text-3xl font-semibold ${s.cls}`}>{s.value}</p>
                  </div>
                  <s.icon className={`h-6 w-6 shrink-0 opacity-50 ${s.cls}`} />
                </div>
              </div>
            ))}
          </section>

          <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Users className="h-4 w-4" /> {t("Musafirë total")}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("Sa mysafirë pritni gjithsej. Numri i mbetur zvogëlohet me secilin që shtohet.")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={2000}
                  value={expectedInput}
                  onChange={(e) => setExpectedInput(e.target.value)}
                  placeholder={t("p.sh. 250")}
                  aria-label={t("Numri total i mysafirëve")}
                  className="w-28 rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
                <Button size="sm" onClick={saveExpectedCount}>
                  {t("Ruaj")}
                </Button>
                {remaining != null ? (
                  <span className="rounded-full border border-success/30 bg-success/10 px-3 py-1 text-xs text-success">
                    {t("Të mbetur:")} <strong>{remaining}</strong>
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">{t("Vendosni totalin")}</span>
                )}
              </div>
            </div>
          </section>

          <OwnerNotifications token={token} />

          <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold">{t("Mbrojtje RSVP një herë")}</h2>
                <p className="text-xs text-muted-foreground">{t("Çdo mysafir mund të dërgojë një përgjigje për ftesën. Nëse ndryshojnë planet, përgjigjja mund të përditësohet në çdo kohë.")}</p>
              </div>
              <Button
                type="button" variant={d.invitation.rsvp_one_time ? "outline" : "default"} className="shrink-0" disabled={oneTimeBusy}
                onClick={async () => {
                  setOneTimeBusy(true);
                  try { await saveOneTime({ data: { token, enabled: !d.invitation.rsvp_one_time } }); await refresh(); }
                  catch { toast.error(t("Cilësimi nuk u ruajt.")); }
                  finally { setOneTimeBusy(false); }
                }}
              >
                {d.invitation.rsvp_one_time ? t("Çaktivizo") : t("Aktivizo")}
              </Button>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Ban className="h-4 w-4" /> {t("Statusi i ftesës")}
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs font-normal ${
                      isClosed
                        ? "border-destructive/30 bg-destructive/10 text-destructive"
                        : "border-success/30 bg-success/10 text-success"
                    }`}
                  >
                    {isClosed ? t("Ndërprerë") : t("Aktive")}
                  </span>
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {isClosed
                    ? t("Linku i ftesës tregon se ftesa ka përfunduar. Mysafirët nuk mund të përgjigjen.")
                    : t("Pas përfundimit të eventit, ndërprijeni linkun që mysafirët të mos dërgojnë më përgjigje.")}
                </p>
              </div>
              <Button
                size="sm"
                variant={isClosed ? "default" : "outline"}
                onClick={onToggleClosed}
              >
                {isClosed ? t("Riaktivizo ftesën") : t("Ndërprit ftesën")}
              </Button>
            </div>
          </section>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section id="mysafiret" className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">{t("Lista e musafirëve")}</h2>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{d.rsvps.length} RSVP</span>
                  <GuestDialog
                    token={token}
                    onSaved={refresh}
                    trigger={
                      <Button size="sm" variant="outline">
                        <Plus className="mr-1 h-4 w-4" /> {t("Shto")}
                      </Button>
                    }
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={shown.length === 0}
                    onClick={exportCsv}
                    aria-label={t("Shkarko CSV")}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {tabs.map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setFilter(t.key)}
                    className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors ${filter === t.key ? "border-foreground bg-foreground text-background" : "border-border hover:bg-muted"}`}
                  >
                    <t.icon className="h-3.5 w-3.5" />
                    {t.label}
                    <span
                      className={`rounded px-1.5 text-[10px] ${filter === t.key ? "bg-background/20" : "bg-muted"}`}
                    >
                      {t.count}
                    </span>
                  </button>
                ))}
              </div>
              <div className="relative mt-3">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={t("Kërko emrin…")}
                  className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm"
                />
              </div>

              {shown.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  {d.rsvps.length === 0
                    ? t("Ende asnjë përgjigje. Ndani lidhjen për të nisur.")
                    : t("Asnjë mysafir nuk përputhet.")}
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {shown.map((r) => {
                    const s = statusOf(r);
                    return (
                      <li key={r.id} className="rounded-lg border border-border p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{r.guest_name}</span>
                              <Badge r={r} />
                              <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">{t(rsvpSourceLabel(r.source))}</span>
                            </div>
                            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                              <Users className="h-3.5 w-3.5" />
                              {r.attending ? t("{n} mysafirë", { n: r.guest_count }) : t("Nuk vjen")} ·{" "}
                              {formatDateTime(r.created_at)}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-1">
                            {s === "pending" ? (
                              <>
                                <Button
                                  size="sm"
                                  className="bg-success text-success-foreground hover:bg-success/90"
                                  onClick={() => act(r.id, "approved")}
                                >
                                  <Check className="mr-1 h-4 w-4" /> {t("Aprovo")}
                                </Button>
                                <Button
                                  size="icon"
                                  variant="outline"
                                  className="h-8 w-8"
                                  aria-label={t("Refuzo {name}", { name: r.guest_name })}
                                  onClick={() => act(r.id, "rejected")}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </>
                            ) : r.attending ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => act(r.id, "pending")}
                              >
                                <RotateCcw className="mr-1 h-3.5 w-3.5" /> {t("Rikthe")}
                              </Button>
                            ) : null}
                            <GuestDialog
                              token={token}
                              guest={r}
                              onSaved={refresh}
                              trigger={
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8"
                                  aria-label={t("Modifiko {name}", { name: r.guest_name })}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              }
                            />
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              aria-label={t("Hiq {name}", { name: r.guest_name })}
                              onClick={() => onDelete(r.id, r.guest_name)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                        {r.note ? (
                          <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm italic">
                            “{r.note}”
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <aside className="space-y-5">
              {isPremiumTheme(inv.theme) ? (
                <PremiumCoverPanel
                  key={inv.cover_url ?? "none"}
                  token={token}
                  theme={inv.theme as ThemeId}
                  coverUrl={inv.cover_url}
                  initial={{ pos_x: inv.cover_pos_x, pos_y: inv.cover_pos_y, zoom: inv.cover_zoom }}
                />
              ) : null}
              <section className="rounded-xl border border-border bg-card p-4 text-sm sm:p-5">
                <h2 className="flex items-center gap-2 font-semibold">
                  <Share2 className="h-4 w-4" /> {t("Linku i ftesës")}
                </h2>
                <p className="mt-2 break-all rounded-md bg-muted px-3 py-2 text-xs">{link}</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3 w-full"
                  onClick={() => {
                    navigator.clipboard.writeText(link);
                    toast.success(t("Lidhja u kopjua."));
                  }}
                >
                  <Copy className="mr-1.5 h-4 w-4" /> {t("Kopjo lidhjen")}
                </Button>
                <Button size="sm" variant="outline" className="mt-2 w-full" onClick={async () => {
                  try { await navigator.clipboard.writeText(coupleInvitationUrl(inv.canonical_path!)); toast.success(t("Lidhja për çift u kopjua.")); }
                  catch { toast.error(t("Lidhja nuk u kopjua. Provoni përsëri.")); }
                }}>
                  <Copy className="mr-1.5 h-4 w-4" /> {t("Kopjo lidhje për Çift")}
                </Button>
              </section>
              <InvitationQrPanel language={inv.language} url={link} defaultNames={`${inv.partner_one} ${invitationTexts[invitationLanguage(inv.language)].and} ${inv.partner_two}`} />
            </aside>
          </div>
          <p className="text-center text-xs text-muted-foreground">
            {t("Ruajeni këtë faqe te favoritët — vetëm kjo adresë hap panelin tuaj.")}
          </p>
        </main>
      </div>
    </div>
    </DashboardLanguage>
  );
}
