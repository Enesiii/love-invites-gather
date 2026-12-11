# Invitation URL rules

- Canonical invitation URLs are maintained transactionally by database triggers from immutable public_number (creation year + invitation_number), never payment order numbers; URL history reserves previous paths. Use invitation-url.ts and PublicInvitationLink for sharing. Why: edits cannot break old links or duplicate identities.
- All public guest reads resolve through public-invitation.server.ts and no-store access gates (activation, order status, archive, pause, 30-day expiry); RSVP writes use the same eligibility rule. Why: canonical routes and redirects must never reveal inactive invitations or stale paid access.
- Owner RSVP push uses owner_push_subscriptions (service_role only), authorized by manage_token; sent after RSVP insert, never blocking it. Why: owners only, one send per RSVP.
- RSVP browser identity applies only when invitations.rsvp_one_time is on (owner toggle, default off): invitation-specific HttpOnly random cookie, hashed nullable RSVP key with composite unique constraint; same browser may update its own reply via explicit update. When off, plain inserts with no cookie. Why: owner chooses; existing rows untouched.

- Couple links use the original canonical path with validated `?couple=1`; render the same InvitationCard, store `rsvps.source` on the original invitation_id, and domain-separate couple browser cookies/hashes. Why: one live content source and dashboard, independent RSVP identity without duplicate orders.
- Customer dashboard UI translates via `dashboard-i18n.tsx` (keyed by Albanian text) using the invitation's saved language; Albanian outside `DashboardLanguage`. Why: no second language setting.
