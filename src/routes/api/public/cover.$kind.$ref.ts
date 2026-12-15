import { createFileRoute } from "@tanstack/react-router";

// Serves an invitation's cover photo only while the page that shows it is
// still accessible; nothing is cacheable and no storage link is ever exposed.
export const Route = createFileRoute("/api/public/cover/$kind/$ref")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { coverPathFor, mediaNotFound, privateFileResponse } = await import("@/lib/private-media.server");
        const kind = params.kind;
        if (kind !== "p" && kind !== "m" && kind !== "o") return mediaNotFound();
        try {
          const path = await coverPathFor(kind, params.ref);
          return path ? await privateFileResponse(path) : mediaNotFound();
        } catch {
          return mediaNotFound();
        }
      },
    },
  },
});
