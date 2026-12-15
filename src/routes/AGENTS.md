# Route rules
- Every route sets `staticData.sitemap`; `/sitemap.xml` is derived from the router (`src/lib/sitemap.ts`). Customer invitations, panels, payment, sign-in, admin, previews and API routes stay `false`. Why: only public marketing and creator pages should be discoverable.
