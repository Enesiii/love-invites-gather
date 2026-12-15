import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { getInvitation } from "@/lib/invitations.functions";
import { PublicInvitationError, PublicInvitationNotFound } from "@/components/PublicInvitationStates";

// Previously shared UUID links never render duplicate guest pages.
export const Route = createFileRoute("/ftesa/$id")({
  staticData: { sitemap: false },
  loader: async ({ params }) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.id)) throw notFound();
    const inv = await getInvitation({ data: { id: params.id } });
    if (!inv) throw notFound();
    throw redirect({ href: inv.canonical_path, statusCode: 301, replace: true, headers: { "Cache-Control": "private, no-store" } });
  },
  head: () => ({ meta: [{ title: "Ftesa Jonë" }, { name: "robots", content: "noindex" }] }),
  errorComponent: PublicInvitationError,
  notFoundComponent: PublicInvitationNotFound,
});
