import { panelManifest } from "@/lib/panel-manifest";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/api/public/panel-manifest/$token")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: ({ params }) => {
        const parsed = z.string().uuid().safeParse(params.token);
        if (!parsed.success) {
          return Response.json({ error: "Invalid panel link" }, { status: 400 });
        }
        return Response.json(panelManifest(parsed.data), {
          headers: {
            "Content-Type": "application/manifest+json; charset=utf-8",
            "Cache-Control": "private, no-store",
          },
        });
      },
    },
  },
});
