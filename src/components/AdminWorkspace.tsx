import { PublicInvitationLink } from "@/components/PublicInvitationLink";
import { invitationUrl, buildInvitationPath } from "@/lib/invitation-url";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { InvitationCard } from "@/components/InvitationCard";
import { CoverPhotoEditor, checkCoverFile, fileToBase64 } from "@/components/CoverPhotoEditor";
import {
  ALL_THEME_IDS,
  THEME_LABELS,
  THEME_IDS,
  KANAGJEGJI_THEMES,
  SYNETI_THEMES,
  isPremiumTheme,
} from "@/lib/themes";
import {
  CATEGORY_LABELS,
  packageLabel,
  packageForTheme,
  type InvitationCategory,
} from "@/lib/payment-shared";
import {
  invitationStatus,
  ADMIN_STATUS_LABELS,
  adminFieldsSchema,
  type AdminFields,
} from "@/lib/admin-validation";
import {
  getAdminWorkspace,
  getAdminInvitationDetail,
  saveAdminInvitation,
  archiveAdminInvitations,
  deleteAdminTestInvitations,
  setAdminNextNumber,
  getAdminAudit,
  setAdminTemplate,
  retryAdminFileCleanup,
  saveAdminGuest,
  removeAdminMedia,
  getAdminDeletionImpact,
} from "@/lib/admin.functions";

type Detail = Awaited<ReturnType<typeof getAdminInvitationDetail>>;
type Workspace = Awaited<ReturnType<typeof getAdminWorkspace>>;
const api = getRouteApi("/admin");
const selectClass = "h-10 max-w-full rounded-md border border-input bg-background px-3 text-sm";
function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1 text-sm">
      {label}
      <select
        aria-label={label}
        className={selectClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
    </label>
  );
}
function useAdminAction<T>(fn: (input: T) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin-workspace"] });
      await qc.invalidateQueries({ queryKey: ["admin-detail"] });
      await qc.invalidateQueries({ queryKey: ["admin-audit"] });
      toast.success("Ndryshimet u ruajtën.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
export function AdminWorkspace({ credential }: { credential: string }) {
  const state = api.useSearch();
  const navigate = useNavigate({ from: "/admin" });
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const load = useServerFn(getAdminWorkspace);
  const archive = useAdminAction(useServerFn(archiveAdminInvitations));
  const remove = useAdminAction(useServerFn(deleteAdminTestInvitations));
  const cleanup = useAdminAction(useServerFn(retryAdminFileCleanup));
  const impactLoad = useServerFn(getAdminDeletionImpact);
  const params = {
    q: state.q ?? "",
    category: (["wedding", "kanagjegji", "syneti"].includes(state.category ?? "")
      ? state.category
      : "") as "" | InvitationCategory,
    package: (["classic", "premium"].includes(state.pkg ?? "") ? state.pkg : "") as
      "" | "classic" | "premium",
    status: state.status ?? "",
    test: (["test", "real"].includes(state.test ?? "") ? state.test : "") as "" | "test" | "real",
    archived: state.panel === "archived",
    offset: Math.max(0, Math.trunc(state.offset ?? 0)),
  };
  const query = useQuery({
    queryKey: ["admin-workspace", params],
    queryFn: () => load({ data: { key: credential, ...params } }),
    staleTime: 0,
    gcTime: 0,
  });
  const change = (values: Partial<typeof state>) => {
    setSelected([]);
    void navigate({ search: (prev) => ({ ...prev, offset: 0, ...values }), replace: true });
  };
  const panel = state.panel ?? "invitations";
  const busy = archive.isPending || remove.isPending;
  const [confirming, setConfirming] = useState<"archive" | "restore" | "delete" | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [note, setNote] = useState("");
  const impact = useQuery({
    queryKey: ["admin-impact", selected],
    queryFn: () => impactLoad({ data: { key: credential, ids: selected } }),
    enabled: !!confirming && selected.length > 0,
    staleTime: 0,
    gcTime: 0,
  });
  if (query.isPending)
    return (
      <p role="status" className="mt-6">
        Duke ngarkuar administrimin…
      </p>
    );
  if (query.isError)
    return (
      <div role="alert" className="mt-6">
        <p>{query.error.message}</p>
        <Button onClick={() => query.refetch()}>Provo përsëri</Button>
      </div>
    );
  const data = query.data;
  const picked = data.invitations.filter((i) => selected.includes(i.id));
  const canDelete =
    picked.length > 0 &&
    picked.every((i) => !!i.archived_at);
  const tabs = [
    ["dashboard", "Përmbledhja"],
    ["invitations", "Ftesat"],
    ["archived", "Të arkivuara"],
    ["customers", "Klientët"],
    ["numbering", "Numërimi"],
    ["templates", "Dizajnet"],
    ["audit", "Historiku"],
  ];
  return (
    <section className="mt-6 space-y-5">
      <nav className="flex flex-wrap gap-2" aria-label="Menaxhimi i ftesave">
        {tabs.map(([id, label]) => (
          <Button
            key={id}
            size="sm"
            variant={panel === id ? "default" : "outline"}
            onClick={() => change({ panel: id })}
          >
            {label}
          </Button>
        ))}
      </nav>
      {panel === "dashboard" && (
        <>
          <h2 className="font-display text-2xl">Përmbledhja e platformës</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              ["total", "Ftesa gjithsej"],
              ["active", "Aktive"],
              ["pending", "Në pritje pagese"],
              ["paid", "Porosi të paguara"],
              ["expired", "Të skaduara"],
              ["archived", "Të arkivuara"],
              ["wedding", "Dasmë"],
              ["kanagjegji", "Kanagjegji"],
              ["syneti", "Syneti"],
              ["classic", "Klasike"],
              ["premium", "Premium"],
              ["revenue", "Të ardhura të konfirmuara (€)"],
            ].map(([k, l]) => (
              <div key={k} className="rounded-lg border bg-card p-4">
                <p className="text-sm text-muted-foreground">{l}</p>
                <strong className="text-2xl">{data.stats[k ?? ""] ?? 0}</strong>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            Të ardhurat përfshijnë vetëm pagesat e konfirmuara në EUR. Historiku tregon veprimet e
            fundit.
          </p>
        </>
      )}
      {["invitations", "archived", "customers"].includes(panel) && (
        <>
          <h2 className="font-display text-2xl">
            {panel === "archived"
              ? "Ftesat e arkivuara"
              : panel === "customers"
                ? "Klientët dhe historiku i porosive"
                : "Ftesat e klientëve"}
          </h2>
          <Label htmlFor="managed-search">
            Kërko emrat, klientin, emailin, telefonin, ID ose numrin
          </Label>
          <Input
            id="managed-search"
            value={state.q ?? ""}
            onChange={(e) => change({ q: e.target.value })}
          />
          <div className="grid gap-3 sm:grid-cols-4">
            <Select
              label="Kategoria"
              value={params.category}
              onChange={(v) => change({ category: v })}
            >
              <option value="">Të gjitha</option>
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
            <Select label="Paketa" value={params.package} onChange={(v) => change({ pkg: v })}>
              <option value="">Të gjitha</option>
              <option value="classic">Klasike</option>
              <option value="premium">Premium</option>
            </Select>
            <Select label="Statusi" value={params.status} onChange={(v) => change({ status: v })}>
              <option value="">Të gjitha</option>
              {Object.entries(ADMIN_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
            <Select
              label="Lloji i të dhënave"
              value={params.test}
              onChange={(v) => change({ test: v })}
            >
              <option value="">Të gjitha</option>
              <option value="test">Testuese</option>
              <option value="real">Klientë realë</option>
            </Select>
          </div>
          {panel !== "customers" && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={!!data.invitations.length && selected.length === data.invitations.length}
                  onChange={(e) =>
                    setSelected(e.target.checked ? data.invitations.map((i) => i.id) : [])
                  }
                />
                Zgjidh faqen ({selected.length})
              </label>
              <Button
                size="sm"
                disabled={!selected.length || busy}
                onClick={() => setConfirming(panel === "archived" ? "restore" : "archive")}
              >
                {panel === "archived" ? "Rikthe të zgjedhurat" : "Arkivo të zgjedhurat"}
              </Button>
              {panel === "archived" && (
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={!canDelete || busy}
                  onClick={() => setConfirming("delete")}
                >
                  Fshij përgjithmonë
                </Button>
              )}
            </div>
          )}
          <div className="space-y-3">
            {data.invitations.map((inv) => {
              const order = data.orders.find((o) => o.invitation_id === inv.id);
              return (
                <article key={inv.id} className="rounded-lg border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {panel !== "customers" && (
                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            aria-label={`Zgjidh ftesën ${inv.invitation_number}`}
                            checked={selected.includes(inv.id)}
                            onChange={(e) =>
                              setSelected(
                                e.target.checked
                                  ? [...selected, inv.id]
                                  : selected.filter((id) => id !== inv.id),
                              )
                            }
                          />
                          Ftesa #{inv.invitation_number} · {inv.is_test ? "TEST" : "Klient"}
                        </label>
                      )}
                      <h3 className="font-display text-2xl break-words">
                        {[inv.partner_one, inv.partner_two].filter(Boolean).join(" & ")}
                      </h3>
                      <p className="text-sm">
                        {CATEGORY_LABELS[inv.category as InvitationCategory]} ·{" "}
                        {ADMIN_STATUS_LABELS[invitationStatus(inv, order)] ??
                          invitationStatus(inv, order)}{" "}
                        · {order ? packageLabel(inv.category, order.package) : "Pa porosi"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {inv.event_date} · {inv.event_time} · {inv.venue}
                      </p>
                      {order && (
                        <p className="mt-2 break-words text-sm">
                          {order.order_number} · {order.amount} {order.currency} ·{" "}
                          {order.customer_name} · {order.customer_email} · {order.customer_phone}
                        </p>
                      )}
                      <p className="mt-1 break-all text-xs text-muted-foreground">ID: {inv.id}</p>
                      <p className="mt-1 text-xs text-muted-foreground">Numri i ftesës: {inv.public_number}</p>
                      {inv.canonical_path && <p className="mt-1 break-all text-xs text-muted-foreground">URL: {invitationUrl(inv.canonical_path)}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => setEditing(inv.id)}>
                        Edito ftesën
                      </Button>
                      <Button size="sm" variant="outline" asChild>
                        <PublicInvitationLink
                          path={inv.canonical_path}
                          target="_blank"
                        >
                          Hap ftesën
                        </PublicInvitationLink>
                      </Button>
                      <Button size="sm" variant="outline" asChild>
                        <Link
                          to="/menaxho/$token"
                          params={{ token: inv.manage_token }}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Hap panelin privat
                        </Link>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          void navigator.clipboard
                            .writeText(inv.canonical_path ? invitationUrl(inv.canonical_path) : "")
                            .then(
                              () => toast.success("Linku u kopjua."),
                              () => toast.error("Kopjimi dështoi."),
                            );
                        }}
                      >
                        Kopjo linkun
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
            {!data.invitations.length && <p>Nuk u gjetën ftesa për këta filtra.</p>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              disabled={!params.offset}
              onClick={() => change({ offset: Math.max(0, params.offset - 50) })}
            >
              Më parë
            </Button>
            <span>
              {params.offset + 1}–{Math.min(params.offset + 50, data.count)} nga {data.count}
            </span>
            <Button
              variant="outline"
              disabled={params.offset + 50 >= data.count}
              onClick={() => change({ offset: params.offset + 50 })}
            >
              Tjetra
            </Button>
          </div>
        </>
      )}
      {panel === "numbering" && <NumberControls credential={credential} data={data} />}
      {panel === "templates" && <TemplateControls credential={credential} data={data} />}
      {panel === "audit" && <AuditPanel credential={credential} />}
      {data.cleanup.length > 0 && (
        <div className="rounded-lg border p-4">
          <p>
            {data.cleanup.length} pastrime skedarësh në pritje. Skedarët e përbashkët nuk fshihen.
          </p>
          <Button
            disabled={cleanup.isPending}
            onClick={() => cleanup.mutate({ data: { key: credential } })}
          >
            Riprovo pastrimin e skedarëve
          </Button>
          {data.cleanup.map((j) => (
            <p key={j.id} className="break-words text-sm text-destructive">
              {j.error}
            </p>
          ))}
        </div>
      )}
      <Dialog
        open={!!confirming}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setConfirming(null);
            setConfirmation("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirming === "delete"
                ? "Fshirje e përhershme e ftesave"
                : confirming === "restore"
                  ? "Rikthe ftesat"
                  : "Arkivo ftesat"}
            </DialogTitle>
            <DialogDescription>
              {selected.length} ftesa. Arkivimi i fsheh nga publiku, pa fshirë të dhënat. Fshirja e
              përhershme heq përgjigjet, abonimet, mediat dhe porositë e papaguara të lidhura;
              historiku dhe numrat e rezervuar ruhen. Pagesat e konfirmuara janë të mbrojtura.
            </DialogDescription>
          </DialogHeader>
          {picked.map((i) => (
            <p key={i.id}>
              #{i.invitation_number}: {i.partner_one} {i.partner_two}
            </p>
          ))}
          {impact.isPending && <p role="status">Duke kontrolluar të dhënat e lidhura…</p>}
          {impact.isError && <p role="alert">{impact.error.message}</p>}
          {impact.data && (
            <p>
              {impact.data.invitations} ftesa · {impact.data.guests} përgjigje RSVP ·{" "}
              {impact.data.orders} porosi · {impact.data.media} media · {impact.data.covers} foto
              kryesore · {impact.data.subscriptions} abonime push. Numrat dhe historiku i
              administrimit ruhen.
            </p>
          )}
          <Label htmlFor="action-note">Shënim i administratorit</Label>
          <Textarea
            id="action-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
          />
          {confirming === "delete" && (
            <>
              <Label htmlFor="delete-confirm">Shkruani DELETE INVITATIONS</Label>
              <Input
                id="delete-confirm"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
              />
            </>
          )}
          <Button
            disabled={
              busy ||
              !impact.data ||
              impact.isFetching ||
              impact.isError ||
              (confirming === "delete" && confirmation !== "DELETE INVITATIONS")
            }
            variant={confirming === "delete" ? "destructive" : "default"}
            onClick={async () => {
              try {
                if (confirming === "delete")
                  await remove.mutateAsync({
                    data: {
                      key: credential,
                      ids: selected,
                      note,
                      confirmation: "DELETE INVITATIONS",
                    },
                  });
                else
                  await archive.mutateAsync({
                    data: {
                      key: credential,
                      ids: selected,
                      note,
                      restore: confirming === "restore",
                    },
                  });
                setSelected([]);
                setConfirming(null);
                setConfirmation("");
              } catch {
                /* mutation displays failure */
              }
            }}
          >
            Konfirmo
          </Button>
        </DialogContent>
      </Dialog>
      {editing && (
        <InvitationEditor credential={credential} id={editing} close={() => setEditing(null)} />
      )}
    </section>
  );
}
function NumberControls({ credential, data }: { credential: string; data: Workspace }) {
  const mutation = useAdminAction(useServerFn(setAdminNextNumber));
  const [kind, setKind] = useState<"invitation" | "order">("invitation");
  const [next, setNext] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [note, setNote] = useState("");
  return (
    <div className="max-w-lg space-y-4">
      <h2 className="font-display text-2xl">Menaxhimi i numrave të ftesave</h2>
      <p>
        Numri më i lartë ekzistues: {data.numbering.invitation_highest}. Numri më i lartë i
        rezervuar: {data.numbering.invitation_reserved}. Ftesa e ardhshme:{" "}
        {data.numbering.invitation_next}.
      </p>
      <p>
        Porosia e ardhshme: FD-{data.numbering.order_year}-
        {String(data.numbering.order_next).padStart(6, "0")}. Numërimi i porosive është i veçantë.
      </p>
      <p className="text-sm text-muted-foreground">
        Numrat e rezervuar nuk ripërdoren, edhe pas fshirjes, për të mbrojtur historikun. Mund të
        ulet një numër i ardhshëm vetëm mbi çdo numër të rezervuar. Numrat e klientëve nuk
        ndryshohen.
      </p>
      <Select label="Numërimi" value={kind} onChange={(v) => setKind(v as typeof kind)}>
        <option value="invitation">Ftesat</option>
        <option value="order">Porositë</option>
      </Select>
      <Label htmlFor="next-number">Numri i ardhshëm</Label>
      <Input
        id="next-number"
        type="number"
        min={1}
        value={next}
        onChange={(e) => setNext(e.target.value)}
      />
      <Label htmlFor="number-note">Arsyeja</Label>
      <Textarea
        id="number-note"
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <Label htmlFor="number-confirm">Shkruani CHANGE NEXT NUMBER</Label>
      <Input
        id="number-confirm"
        value={confirmation}
        onChange={(e) => setConfirmation(e.target.value)}
      />
      <Button
        disabled={mutation.isPending || confirmation !== "CHANGE NEXT NUMBER" || !next}
        onClick={() =>
          mutation.mutate({
            data: {
              key: credential,
              kind,
              next: Number(next),
              confirmation: "CHANGE NEXT NUMBER",
              note,
            },
          })
        }
      >
        Ndrysho numrin e ardhshëm
      </Button>
    </div>
  );
}
function TemplateControls({ credential, data }: { credential: string; data: Workspace }) {
  const mutation = useAdminAction(useServerFn(setAdminTemplate));
  return (
    <div className="space-y-3">
      <h2 className="font-display text-2xl">Dizajnet dhe kategoritë</h2>
      <p>Çaktivizimi ndalon krijimet e reja. Ftesat ekzistuese nuk ndryshojnë.</p>
      {ALL_THEME_IDS.map((theme) => {
        const active = data.templates.find((t) => t.theme === theme)?.active ?? true;
        return (
          <div
            key={theme}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
          >
            <span>
              {THEME_LABELS[theme]} · {active ? "Aktiv" : "Joaktiv"}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate({ data: { key: credential, theme, active: !active } })}
            >
              {active ? "Çaktivizo" : "Aktivizo"}
            </Button>
          </div>
        );
      })}
    </div>
  );
}
function AuditPanel({ credential }: { credential: string }) {
  const load = useServerFn(getAdminAudit);
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: ["admin-audit", offset],
    queryFn: () => load({ data: { key: credential, offset, entity: "" } }),
    gcTime: 0,
  });
  return (
    <div className="space-y-3">
      <h2 className="font-display text-2xl">Historiku i administratorit</h2>
      <p className="text-sm">
        admin-key identifikon autorizimin me kodin e përbashkët; service tregon një veprim të
        shërbimit, jo identitet individual.
      </p>
      {query.isPending && <p>Duke ngarkuar…</p>}
      {query.isError && <p role="alert">{query.error.message}</p>}
      {query.data?.rows.map((row) => (
        <details key={row.id} className="rounded-lg border p-3">
          <summary className="cursor-pointer break-words">
            {new Date(row.created_at).toLocaleString()} · {row.actor} · {row.action} ·{" "}
            {row.entity_type}
          </summary>
          <p className="break-all text-xs">{row.entity_id}</p>
          <p>{row.note}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <h3>Para</h3>
              <pre className="overflow-auto text-xs">
                {JSON.stringify(row.before_values, null, 2)}
              </pre>
            </div>
            <div>
              <h3>Pas</h3>
              <pre className="overflow-auto text-xs">
                {JSON.stringify(row.after_values, null, 2)}
              </pre>
            </div>
          </div>
        </details>
      ))}
      <div className="flex gap-3">
        <Button disabled={!offset} onClick={() => setOffset(Math.max(0, offset - 50))}>
          Më parë
        </Button>
        <Button
          disabled={offset + 50 >= (query.data?.count ?? 0)}
          onClick={() => setOffset(offset + 50)}
        >
          Tjetra
        </Button>
      </div>
    </div>
  );
}
// Private files are fetched with the admin's own session on every view, so
// nothing outlives a removed role the way a shareable link would.
async function adminFile(credential: string, invitation: string, file: string) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;
  const res = await fetch(`/api/admin-media?invitation=${invitation}&file=${file}`, {
    headers: { Authorization: `Bearer ${token}`, "x-admin-key": credential },
  });
  return res.ok ? URL.createObjectURL(await res.blob()) : null;
}
function AdminVideo({ credential, invitation, id }: { credential: string; invitation: string; id: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  if (url) return <video className="w-full" controls src={url} />;
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        setUrl(await adminFile(credential, invitation, id));
        setBusy(false);
      }}
    >
      {busy ? "Duke ngarkuar…" : "Shfaq videon"}
    </Button>
  );
}
function InvitationEditor({
  credential,
  id,
  close,
}: {
  credential: string;
  id: string;
  close: () => void;
}) {
  const load = useServerFn(getAdminInvitationDetail);
  const query = useQuery({
    queryKey: ["admin-detail", id],
    queryFn: async () => {
      const detail = await load({ data: { key: credential, id } });
      const [cover_url, media] = await Promise.all([
        detail.invitation.cover_path ? adminFile(credential, id, "cover") : null,
        Promise.all(
          detail.media.map(async (p) => ({
            ...p,
            url: p.kind === "image" ? await adminFile(credential, id, p.id) : null,
          })),
        ),
      ]);
      return { ...detail, invitation: { ...detail.invitation, cover_url }, media };
    },
    gcTime: 0,
    staleTime: 0,
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>Edito ftesën</DialogTitle>
          <DialogDescription>
            Ndryshimet ruhen në të njëjtën ftesë. ID, numri, linku, gjuha dhe përgjigjet ekzistuese
            ruhen.
          </DialogDescription>
        </DialogHeader>
        {query.isPending && <p>Duke ngarkuar…</p>}
        {query.isError && <p role="alert">{query.error.message}</p>}
        {query.data && <EditorForm credential={credential} detail={query.data} close={close} />}
      </DialogContent>
    </Dialog>
  );
}
function EditorForm({
  credential,
  detail,
  close,
}: {
  credential: string;
  detail: Detail;
  close: () => void;
}) {
  const inv = detail.invitation;
  const order = detail.orders[0];
  const save = useAdminAction(useServerFn(saveAdminInvitation));
  const [fields, setFields] = useState<AdminFields>(() =>
    adminFieldsSchema.parse({
      partner_one: inv.partner_one,
      partner_two: inv.partner_two,
      event_date: inv.event_date,
      event_time: inv.event_time,
      venue: inv.venue,
      address: inv.address,
      message: inv.message,
      parents: inv.parents,
      maps_url: inv.maps_url,
      music: inv.music,
      theme: inv.theme,
      cover_pos_x: inv.cover_pos_x,
      cover_pos_y: inv.cover_pos_y,
      cover_zoom: inv.cover_zoom,
      expected_guests: inv.expected_guests,
      admin_note: inv.admin_note,
      is_test: inv.is_test,
      closed_at: inv.closed_at,
    }),
  );
  const [note, setNote] = useState("");
  const [commercial, setCommercial] = useState(false);
  const [commercialConfirm, setCommercialConfirm] = useState(false);
  const [price, setPrice] = useState(order?.amount ?? 0);
  const [pkg, setPkg] = useState<"classic" | "premium">(
    order?.package === "premium" ? "premium" : "classic",
  );
  const [customer, setCustomer] = useState({
    customer_name: order?.customer_name ?? "",
    customer_email: order?.customer_email ?? "",
    customer_phone: order?.customer_phone ?? "",
  });
  const [cover, setCover] = useState<{ base64?: string; remove: boolean } | undefined>();
  const [url, setUrl] = useState(inv.cover_url);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [preview, setPreview] = useState(true);
  useEffect(
    () => () => {
      if (localUrl) URL.revokeObjectURL(localUrl);
    },
    [localUrl],
  );
  const themes =
    inv.category === "kanagjegji"
      ? KANAGJEGJI_THEMES
      : inv.category === "syneti"
        ? SYNETI_THEMES
        : THEME_IDS;
  const update = <K extends keyof AdminFields>(key: K, value: AdminFields[K]) =>
    setFields((prev) => ({ ...prev, [key]: value }));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const validated = adminFieldsSchema.parse(fields);
      await save.mutateAsync({
        data: {
          key: credential,
          id: inv.id,
          revision: inv.revision,
          fields: validated,
          note,
          ...(commercial && order ? { order: { package: pkg, amount: price, ...customer } } : {}),
          ...(cover ? { cover } : {}),
        },
      });
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ruajtja dështoi.");
    }
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span>
          Ftesa {inv.public_number ?? `#${inv.invitation_number}`} · {CATEGORY_LABELS[inv.category as InvitationCategory]} ·
          Gjuha: {inv.language ?? "sq"}
        </span>
        <Button size="sm" variant="outline" onClick={() => setPreview(!preview)}>
          {preview ? "Fshih parapamjen" : "Parapamje para ruajtjes"}
        </Button>
      </div>
      {inv.canonical_path && <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
        <p className="break-all">URL aktuale: {invitationUrl(inv.canonical_path)}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(invitationUrl(inv.canonical_path!)).then(() => toast.success("Linku u kopjua."), () => toast.error("Kopjimi dështoi.")); }}>Kopjo URL</Button>
          <Button size="sm" variant="outline" asChild><PublicInvitationLink path={inv.canonical_path} target="_blank">Hap ftesën</PublicInvitationLink></Button>
        </div>
        {inv.public_number && /^\d{4}-\d{2}-\d{2}$/.test(fields.event_date) && <p className="break-all text-xs text-muted-foreground">URL pas ruajtjes: {invitationUrl(buildInvitationPath({ category: inv.category, partner_one: fields.partner_one, partner_two: fields.partner_two, event_date: fields.event_date, public_number: inv.public_number }))}</p>}
      </div>}
      <div className={`grid gap-6 ${preview ? "lg:grid-cols-2" : ""}`}>
        <form onSubmit={submit} className="min-w-0 space-y-4">
          <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-4">
            <Select
              label="Zgjidh dizajnin e ftesës"
              value={fields.theme}
              onChange={(v) => {
                update("theme", v as AdminFields["theme"]);
                setPreview(true);
              }}
            >
              {themes.map((t) => (
                <option key={t} value={t}>
                  {THEME_LABELS[t]} · {packageLabel(inv.category, packageForTheme(t))}
                </option>
              ))}
            </Select>
            <p className="text-xs text-muted-foreground">
              Zgjidh një dizajn tjetër dhe shiko parapamjen. Kliko “Ruaj ndryshimet” për ta zbatuar në të njëjtën ftesë.
            </p>
            {packageForTheme(fields.theme) !== (order?.package ?? packageForTheme(inv.theme)) && (
              <p className="text-xs text-destructive">
                Ky dizajn i përket një pakete tjetër. Për ta ruajtur, konfirmo ndryshimin e paketës në seksionin e porosisë më poshtë.
              </p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["partner_one", inv.category === "syneti" ? "Emri i djalit" : "Emri i nuses"],
                ["partner_two", "Emri i dhëndrit"],
                ["event_date", "Data e ngjarjes"],
                ["event_time", "Ora"],
                ["venue", "Vendi"],
                ["address", "Adresa"],
                ["parents", "Emrat e prindërve"],
                ["maps_url", "Linku Google Maps"],
              ] as const
            )
              .filter(([k]) => k !== "partner_two" || inv.category === "wedding")
              .map(([k, label]) => (
                <div key={k} className="space-y-1">
                  <Label htmlFor={`edit-${k}`}>{label}</Label>
                  <Input
                    id={`edit-${k}`}
                    type={k === "event_date" ? "date" : k === "event_time" ? "time" : "text"}
                    value={fields[k] ?? ""}
                    onChange={(e) => update(k, e.target.value)}
                  />
                </div>
              ))}
          </div>
          <Label htmlFor="edit-message">Mesazhi personal / përshkrimi</Label>
          <Textarea
            id="edit-message"
            rows={4}
            maxLength={500}
            value={fields.message ?? ""}
            onChange={(e) => update("message", e.target.value)}
          />
          <Select
            label="Muzika"
            value={fields.music ?? "none"}
            onChange={(v) => update("music", v as AdminFields["music"])}
          >
            {["none", "henna", "romantic", "waltz", "celebration"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </Select>
          <Label htmlFor="edit-expected">Mysafirë të pritur</Label>
          <Input
            id="edit-expected"
            type="number"
            min={0}
            max={2000}
            value={fields.expected_guests ?? ""}
            onChange={(e) =>
              update("expected_guests", e.target.value === "" ? null : Number(e.target.value))
            }
          />
          {(isPremiumTheme(fields.theme) || inv.category === "syneti" || url) && (
            <CoverPhotoEditor
              url={url}
              pos={{
                pos_x: fields.cover_pos_x,
                pos_y: fields.cover_pos_y,
                zoom: fields.cover_zoom,
              }}
              busy={preparing || save.isPending}
              onPos={(p) =>
                setFields((prev) => ({
                  ...prev,
                  cover_pos_x: p.pos_x,
                  cover_pos_y: p.pos_y,
                  cover_zoom: p.zoom,
                }))
              }
              onFile={async (file) => {
                const issue = checkCoverFile(file);
                if (issue) {
                  setError(issue);
                  return;
                }
                setPreparing(true);
                try {
                  const base64 = await fileToBase64(file);
                  const next = URL.createObjectURL(file);
                  setLocalUrl(next);
                  setUrl(next);
                  setCover({ base64, remove: false });
                } catch {
                  setError("Fotoja nuk u lexua.");
                } finally {
                  setPreparing(false);
                }
              }}
              onRemove={() => {
                setUrl(null);
                setCover({ remove: true });
              }}
            />
          )}
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={!!fields.closed_at}
              onChange={(e) =>
                update("closed_at", e.target.checked ? new Date().toISOString() : null)
              }
            />
            Ndërprit përkohësisht ftesën
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={fields.is_test}
              onChange={(e) => update("is_test", e.target.checked)}
            />
            Ftesë testuese
          </label>
          <Label htmlFor="edit-internal">Shënim i brendshëm</Label>
          <Textarea
            id="edit-internal"
            maxLength={2000}
            value={fields.admin_note ?? ""}
            onChange={(e) => update("admin_note", e.target.value)}
          />
          <Label htmlFor="edit-reason">Arsyeja e ndryshimit (historiku)</Label>
          <Textarea
            id="edit-reason"
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {order && (
            <div className="space-y-3 rounded-lg border p-3">
              <p>
                {order.order_number} · {order.status} · {order.amount} EUR
              </p>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={commercial}
                  onChange={(e) => {
                    setCommercial(e.target.checked);
                    setCommercialConfirm(false);
                  }}
                />
                Ndrysho shprehimisht paketën / çmimin / klientin
              </label>
              {commercial && (
                <>
                  <Select
                    label="Paketa e porosisë"
                    value={pkg}
                    onChange={(v) => setPkg(v as typeof pkg)}
                  >
                    <option value="classic">Klasike</option>
                    <option value="premium">Premium</option>
                  </Select>
                  <Label htmlFor="edit-amount">Çmimi EUR</Label>
                  <Input
                    id="edit-amount"
                    type="number"
                    min={0}
                    max={10000}
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                  />
                  {Object.entries(customer).map(([k, v]) => (
                    <label key={k} className="grid gap-1 text-sm">
                      {k === "customer_name"
                        ? "Klienti"
                        : k === "customer_email"
                          ? "Emaili"
                          : "Telefoni"}
                      <Input
                        value={v}
                        onChange={(e) => setCustomer((prev) => ({ ...prev, [k]: e.target.value }))}
                      />
                    </label>
                  ))}
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={commercialConfirm}
                      onChange={(e) => setCommercialConfirm(e.target.checked)}
                    />
                    Konfirmoj ndryshimin e të dhënave tregtare. Statusi i pagesës nuk ndryshon.
                  </label>
                </>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="break-words text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-3">
            <Button
              type="submit"
              disabled={save.isPending || preparing || (commercial && !commercialConfirm)}
            >
              {save.isPending ? "Duke ruajtur…" : "Ruaj ndryshimet"}
            </Button>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={close}>
              Anulo
            </Button>
          </div>
        </form>
        {preview && (
          <div className="min-w-0">
            <h3 className="mb-3 font-display text-xl">Parapamje e drejtpërdrejtë</h3>
            <InvitationCard inv={{ ...inv, ...fields, cover_url: url }} />
            <p className="mt-3 text-xs text-muted-foreground">
              Ndryshimet shfaqen publikisht vetëm pas ruajtjes. Ngjyrat përcaktohen nga dizajni
              ekzistues.
            </p>
          </div>
        )}
      </div>
      <GuestMediaPanel credential={credential} detail={detail} />
    </>
  );
}
function GuestMediaPanel({ credential, detail }: { credential: string; detail: Detail }) {
  const save = useAdminAction(useServerFn(saveAdminGuest));
  const remove = useAdminAction(useServerFn(removeAdminMedia));
  const [guestId, setGuestId] = useState<string | undefined>();
  const [name, setName] = useState("");
  const [attending, setAttending] = useState(true);
  const [count, setCount] = useState(1);
  const [approval, setApproval] = useState<"pending" | "approved" | "rejected">("pending");
  const [note, setNote] = useState("");
  const [media, setMedia] = useState<string | null>(null);
  function exportGuests() {
    const esc = (v: unknown) =>
      `"${String(v ?? "")
        .replace(/^[=+@-]/, "'$&")
        .replace(/"/g, '""')}"`;
    const csv =
      "\uFEFF" +
      [
        ["Emri", "Pjesëmarrja", "Mysafirë", "Aprovimi", "Shënim"],
        ...detail.guests.map((g) => [
          g.guest_name,
          g.attending ? "Po" : "Jo",
          g.guest_count,
          g.approval,
          g.note,
        ]),
      ]
        .map((r) => r.map(esc).join(","))
        .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `mysafiret-${detail.invitation.invitation_number}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return (
    <div className="mt-5 space-y-4 border-t pt-5">
      <h3 className="font-display text-2xl">Mysafirët dhe përgjigjet RSVP</h3>
      <p>
        {detail.guests
          .filter((g) => g.attending && g.approval === "approved")
          .reduce((s, g) => s + g.guest_count, 0)}{" "}
        mysafirë të aprovuar · {detail.guests.filter((g) => !g.attending).length} refuzime
      </p>
      <Button variant="outline" onClick={exportGuests}>
        Eksporto mysafirët CSV (Excel)
      </Button>
      {detail.guests.map((g) => (
        <div
          key={g.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded border p-3"
        >
          <span>
            {g.guest_name} · {g.attending ? `${g.guest_count} mysafirë` : "Nuk merr pjesë"} ·{" "}
            {g.approval}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setGuestId(g.id);
              setName(g.guest_name);
              setAttending(g.attending);
              setCount(Math.max(1, g.guest_count));
              setApproval(g.approval as typeof approval);
              setNote(g.note ?? "");
            }}
          >
            Edito mysafirin
          </Button>
        </div>
      ))}
      <form
        className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({
            data: {
              key: credential,
              id: detail.invitation.id,
              ...(guestId ? { guestId } : {}),
              guest_name: name,
              attending,
              guest_count: count,
              approval,
              note,
            },
          });
        }}
      >
        <label className="grid gap-1">
          Emri i mysafirit
          <Input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="grid gap-1">
          Numri i mysafirëve
          <Input
            type="number"
            min={1}
            max={20}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
          />
        </label>
        <Select
          label="Aprovimi"
          value={approval}
          onChange={(v) => setApproval(v as typeof approval)}
        >
          <option value="pending">Në pritje</option>
          <option value="approved">Aprovuar</option>
          <option value="rejected">Refuzuar</option>
        </Select>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={attending}
            onChange={(e) => setAttending(e.target.checked)}
          />
          Merr pjesë
        </label>
        <label className="grid gap-1">
          Shënim
          <Textarea maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button disabled={save.isPending} type="submit">
            {guestId ? "Ruaj mysafirin" : "Shto mysafirin"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setGuestId(undefined);
              setName("");
              setNote("");
              setCount(1);
              setAttending(true);
              setApproval("pending");
            }}
          >
            Mysafir i ri
          </Button>
        </div>
      </form>
      <h3 className="font-display text-2xl">Media ekzistuese private ({detail.media.length})</h3>
      <p className="text-sm text-muted-foreground">
        Vetëm administratori mund t’i shqyrtojë këtu. Ngarkimet e mysafirëve dhe galeria publike
        mbeten të hequra.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {detail.media.map((p) => (
          <div key={p.id} className="min-w-0 rounded border p-3">
            {p.kind === "video" && (
              <AdminVideo credential={credential} invitation={detail.invitation.id} id={p.id} />
            )}
            {p.url &&
              (p.kind === "video" ? null : (
                <img
                  className="h-40 w-full object-contain"
                  src={p.url}
                  alt="Media e ftesës"
                  loading="lazy"
                />
              ))}
            <Button size="sm" variant="destructive" onClick={() => setMedia(p.id)}>
              Fshij skedarin
            </Button>
          </div>
        ))}
      </div>
      <Dialog
        open={!!media}
        onOpenChange={(open) => {
          if (!open) setMedia(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Fshij këtë media?</DialogTitle>
            <DialogDescription>
              Hiqet vetëm kjo media nga ftesa. Skedarët e përdorur nga ftesa të tjera ose si foto
              kryesore nuk fshihen.
            </DialogDescription>
          </DialogHeader>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={async () => {
              if (media) {
                try {
                  await remove.mutateAsync({
                    data: {
                      key: credential,
                      id: detail.invitation.id,
                      mediaId: media,
                      confirmation: "DELETE MEDIA",
                    },
                  });
                  setMedia(null);
                } catch {
                  /* mutation reports error */
                }
              }
            }}
          >
            Konfirmo fshirjen
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
