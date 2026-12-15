import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { getCanonicalInvitation } from "@/lib/invitations.functions";
import { invitationLanguage } from "@/lib/invitation-language";
import { invitationTexts } from "@/lib/invitation-text";
import { INVITATION_ORIGIN, invitationUrl, publicInvitationParams } from "@/lib/invitation-url";
import { PublicInvitationPage } from "@/components/PublicInvitationPage";
import { PublicInvitationError, PublicInvitationNotFound } from "@/components/PublicInvitationStates";
import { coupleInvitationUrl } from "@/lib/couple-invitation";

export const Route = createFileRoute("/ftesa/$category/$names/$date/$number")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { couple?: string } => search["couple"] === "1" || search["couple"] === 1 ? { couple: "1" } : {},
  loaderDeps: ({ search }) => ({ couple: search.couple === "1" }),
  loader: async ({ params, deps }) => {
    const path = `/ftesa/${params.category}/${params.names}/${params.date}/${params.number}`;
    if (!publicInvitationParams(path.toLowerCase())) throw notFound();
    const inv = await getCanonicalInvitation({ data: { number: params.number } });
    if (!inv) throw notFound();
    // Resolve the immutable identifier, not names or date. Every old path goes straight to the latest URL.
    if (path !== inv.canonical_path) throw redirect({ href: `${inv.canonical_path}${deps.couple ? "?couple=1" : ""}`, statusCode: 301, replace: true, headers: { "Cache-Control": "private, no-store" } });
    return { ...inv, couple: deps.couple };
  },
  head: ({ loaderData: inv }) => {
    const tx = invitationTexts[invitationLanguage(inv?.language)];
    const names = inv ? [inv.partner_one, inv.partner_two].filter(Boolean).join(` ${tx.and} `) : "Ftesa Jonë";
    const title = `${names} — ${tx.invited} | Ftesa Jonë`;
    const description = `${tx.invited}. ${tx.rsvpTitle}`;
    return {
      meta: [
        { title }, { name: "description", content: description },
        { property: "og:title", content: title }, { property: "og:description", content: description },
        { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
        ...(inv ? [{ property: "og:url", content: inv.couple ? coupleInvitationUrl(inv.canonical_path) : invitationUrl(inv.canonical_path) }] : [{ name: "robots", content: "noindex" }]),
        ...(inv?.cover_url ? [{ property: "og:image", content: `${INVITATION_ORIGIN}${inv.cover_url}` }, { name: "twitter:image", content: `${INVITATION_ORIGIN}${inv.cover_url}` }] : []),
      ],
      links: inv ? [{ rel: "canonical", href: inv.couple ? coupleInvitationUrl(inv.canonical_path) : invitationUrl(inv.canonical_path) }] : [],
    };
  },
  component: InvitationPage,
  errorComponent: PublicInvitationError,
  notFoundComponent: PublicInvitationNotFound,
});
function InvitationPage() { const inv = Route.useLoaderData(); return <PublicInvitationPage key={`${inv.id}:${inv.couple}`} inv={inv} couple={inv.couple} />; }
