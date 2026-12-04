import { createFileRoute, redirect } from "@tanstack/react-router";

// Keep previously shared album URLs working without offering event uploads.
export const Route = createFileRoute("/ftesa_/$id/foto")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/ftesa/$id", params: { id: params.id }, replace: true });
  },
});
