# Roadmap

## Admin enhancement
- [x] Inspect database, numbering, storage, authorization, and existing workflows
- [ ] Add admin editing, live preview, internal notes and immutable identifiers
- [ ] Add independent invitation numbers, safe counter controls, audit history
- [ ] Add test labels, archive/restore, guarded bulk deletion and file cleanup
- [ ] Add dashboard, customer history, RSVP/media review and template controls
- [ ] Validate authorization, invariants, and mobile/desktop without live test orders

Admin enhancement paused when credits ran out: additive schema and server-side foundations are in place, but new controls are not connected to the admin interface. Public archive/read filtering, full audit attribution, media moderation, and integration tests remain unfinished. Do not use archive/delete operations until public-read filtering is completed. Existing numbering was not reset and no live test orders were created.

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
