import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { getCanonicalInvitation } from "@/lib/invitations.functions";
import { invitationLanguage } from "@/lib/invitation-language";
import { invitationTexts } from "@/lib/invitation-text";
import { invitationUrl, publicInvitationParams } from "@/lib/invitation-url";
import { PublicInvitationPage } from "@/components/PublicInvitationPage";
import { PublicInvitationError, PublicInvitationNotFound } from "@/components/PublicInvitationStates";

export const Route = createFileRoute("/ftesa/$category/$names/$date/$number")({
  loader: async ({ params }) => {
    const path = `/ftesa/${params.category}/${params.names}/${params.date}/${params.number}`;
    if (!publicInvitationParams(path.toLowerCase())) throw notFound();
    const inv = await getCanonicalInvitation({ data: { number: params.number } });
    if (!inv) throw notFound();
    // Resolve the immutable identifier, not names or date. Every old path goes straight to the latest URL.
    if (path !== inv.canonical_path) throw redirect({ href: inv.canonical_path, statusCode: 301, replace: true, headers: { "Cache-Control": "private, no-store" } });
    return inv;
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
        ...(inv ? [{ property: "og:url", content: invitationUrl(inv.canonical_path) }] : [{ name: "robots", content: "noindex" }]),
        ...(inv?.cover_url ? [{ property: "og:image", content: inv.cover_url }, { name: "twitter:image", content: inv.cover_url }] : []),
      ],
      links: inv ? [{ rel: "canonical", href: invitationUrl(inv.canonical_path) }] : [],
    };
  },
  component: InvitationPage,
  errorComponent: PublicInvitationError,
  notFoundComponent: PublicInvitationNotFound,
});
function InvitationPage() { return <PublicInvitationPage inv={Route.useLoaderData()} />; }
