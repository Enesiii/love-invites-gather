import { createFileRoute } from "@tanstack/react-router";

// Private invitation files for the admin editor. Access is re-checked on every
// request (admin code + signed-in account with the stored admin role).
export const Route = createFileRoute("/api/admin-media")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { adminFilePath, mediaNotFound, privateFileResponse } = await import("@/lib/private-media.server");
        const q = new URL(request.url).searchParams;
        try {
          const path = await adminFilePath(request, q.get("invitation") ?? "", q.get("file") ?? "");
          return path ? await privateFileResponse(path) : mediaNotFound();
        } catch {
          return mediaNotFound();
        }
      },
    },
  },
});
