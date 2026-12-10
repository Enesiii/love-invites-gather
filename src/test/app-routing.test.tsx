import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
  it.each([
    "/ftesa/dasme/ardit-dhe-ela/2026-06-15/fd-2026-000014",
    "/ftesa/kanagjegji/era/2026-06-15/fd-2026-000015",
    "/ftesa/syneti/dion/2026-06-15/fd-2026-000016",
  ])("matches the canonical public route for %s", path => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes(path).at(-1)?.routeId).toBe("/ftesa/$category/$names/$date/$number");
  });
  it("keeps UUID links as a separate legacy route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/ftesa/00000000-0000-4000-8000-000000000001").at(-1)?.routeId).toBe("/ftesa/$id");
  });

});
