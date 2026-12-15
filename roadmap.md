# Roadmap

## Homepage “How to Create Your Invitation”
- [x] Add isolated active public content, four-language steps, ordering and permanent private image storage with signed display URLs; Admin supplies all four images
- [x] Render the saved section after Pricing with responsive image cards and creation link
- [x] Add authorized Admin management for visibility, translations, steps, images, preview and saving
- [x] 164 regression tests passed; desktop/mobile, four languages, Admin edit/add/delete/reorder, private upload/display, save and visibility verified; test content and images removed

## Couple invitation link
- [x] Inspect only the existing owner panel, public route, rendering and RSVP storage
- [x] Add a linked public URL using the same invitation; record RSVP source without duplicating invitations
- [x] Connect localized two-person form and source labels in the combined guest list
- [x] 45 focused tests and 157 regression tests passed; isolated desktop/mobile browser verified original/couple copy, same card, limit and combined labels/totals
- [ ] Live RSVP save-to-dashboard and device notification delivery — not exercised; use permitted isolated fixtures, never customer records

## RSVP browser duplicate protection
- [x] Inspect existing form, storage, access gates, translations and owner notifications; fingerprint existing RSVP fields
- [x] Add nullable anonymous hash and invitation/hash uniqueness without modifying existing records
- [x] Connect secure cookie identity, server conflict handling and exact four-language receipts; retain form and reminders
- [x] 140 automated tests passed; real browser verified secure cookie and reload, simulated returning receipt on desktop/mobile; all five existing RSVP records retain the identical original-field fingerprint
- [ ] Live RSVP submission/dashboard/push delivery — not permitted by the owner's no-live-test-records rule

## Admin enhancement
- [x] Inspect database, numbering, storage, authorization and existing workflows
- [x] Connect category-specific editing, live preview, cover positioning, internal notes and immutable IDs
- [x] Connect safe independent numbering controls and private audit history
- [x] Add test labels, archive/restore, guarded bulk deletion, exact impact counts and retryable file cleanup
- [x] Add bounded dashboard/search/customer views, RSVP editing/Excel-compatible CSV, existing private-media review and template controls
- [x] Protect paid financial history; transactional confirmation/status changes; archive gates cover public/owner/reminder paths
- [x] 87 unit regression tests and read-only desktop/mobile admin, CSV, unsaved preview, access rejection and existing public RSVP form checks
- [ ] Live save/archive/delete/restore/numbering/concurrent-creation and date-change delivery checks — blocked by owner's no-live-test-orders rule; do not modify customer records for tests
- [ ] Actual confirmation email delivery — sending credential unavailable for verification
- [ ] Actual push delivery after an event-date edit — needs a consenting device and permitted test records

Safe limitations: reserved numbers are never reused; confirmed financial history cannot be permanently deleted through ordinary admin controls. No guest upload/gallery sections restored. Shared-key authorization remains (not individual admin accounts). Website copy and email templates remain existing code-managed settings; bank/WhatsApp/order expiry and push settings reuse existing admin sections. Scheduled reminders reflect current dates and retain subscription/kind idempotency.

## Kategoria e re: Ftesa Syneti (spec i ngarkuar)
- [x] Migrim: kategoria `syneti` në invitations/payment_orders/order_requests + rreshti i çmimit €10 në category_packages
- [x] Lib: themes.ts, syneti.ts, syneti.server.ts, syneti.functions.ts, syneti-i18n.ts (SQ/SR/TR/EN)
- [x] Komponentë: SynetiOrnaments, SynetiInvitation (4 dizajne), SynetiOpening (zarf blu)
- [x] Rrugë: /syneti, /syneti/preview/$template, /syneti/krijo
- [x] Integrim: InvitationCard, ftesa.$id, ftesa foto, index (karta e 3-të), admin (filtër + paketa), EditEventDialog, payments/orders/invitations functions
- [x] Stile: sistemi .syneti (blu mbretërore/bardhë/argjend) në styles.css
- [x] Teste: src/test/syneti.test.ts (7 teste) + tsgo + build OK (41 teste gjithsej)
- [x] Verifikim Playwright: rruga e plotë Syneti (krijo €10 → pagesë → konfirmim admin → zarf → RSVP → panel) desktop + mobile; të dhënat e testit u fshinë

## Remove event photo/video sections
- [x] Inspect frontend, backend, schema, storage and dependencies with read-only checks
- [x] Remove guest upload page, dashboard event media, public gallery and translated promises; preserve invitation cover-photo editing
- [x] Verify existing invitation and guest panel on desktop/mobile, legacy album redirect, four languages and 19 previews; 44 regression tests passed and stored-data counts unchanged (no new login, RSVP or payment submitted)

## Saved invitation languages
- [x] Inspect language propagation and add nullable primary language without updating existing records
- [x] Pass selected language through every creator and persist/read it; exclude language from ordinary edits
- [x] Translate all guest templates, RSVP, reminders, calendar and QR text; show owner language
- [x] 56 automated tests passed; all 19 templates checked in four languages; all three creator payloads checked; existing public invitation and owner panel verified without changing records
- [x] Do not create live test orders or submit live RSVP, as requested; paid new-invitation public flows remain unverified end-to-end

## Professional invitation URLs
- [x] Inspect public routes, immutable invitation numbering, creators, sharing, QR, payment and archive rules
- [x] Store unique canonical paths and stable public identifiers; preserve URL history on edits
- [x] Add canonical public route, legacy redirects, canonical metadata and missing/inactive access handling
- [x] Update admin/customer links, QR, WhatsApp, confirmation emails, calendar and push links
- [x] Run regression tests and read-only desktop/mobile public checks without live test orders
- [ ] Live creation/edit-save/RSVP submission and email/push delivery checks — blocked by the owner’s no-live-test-orders rule and delivery prerequisites. In-memory tests cover category generation, name/date changes, number preservation, access gates, RSVP payloads and calendar URLs; read-only browser checks cover redirects, refresh, 404, admin/customer copy and open controls, actual QR decoding and WhatsApp destination.

## SEO review
- [x] Read current SEO findings and report them
- [x] Sitemap at /sitemap.xml lists the six public pages; referenced from robots.txt
