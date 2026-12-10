# Invitation URL rules

- Canonical invitation URLs are maintained transactionally by database triggers from immutable public_number (creation year + invitation_number), never payment order numbers; URL history reserves previous paths. Use invitation-url.ts and PublicInvitationLink for sharing. Why: edits cannot break old links or duplicate identities.
- All public guest reads resolve through public-invitation.server.ts and no-store access gates (activation, order status, archive, pause, 30-day expiry); RSVP writes use the same eligibility rule. Why: canonical routes and redirects must never reveal inactive invitations or stale paid access.
- Owner RSVP push uses owner_push_subscriptions (service_role only), authorized by manage_token; sent after RSVP insert, never blocking it. Why: owners only, one send per RSVP.
- RSVP browser identity uses an invitation-specific HttpOnly secure random cookie and a hashed nullable RSVP key with a composite unique constraint; status initializes identity before submission, and conflict-ignore writes never update existing responses or resend owner push. Why: concurrent clicks must produce one record while legacy/manual replies remain untouched.
