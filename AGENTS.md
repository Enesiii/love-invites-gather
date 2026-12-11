<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Wedding invitations
- AdminWorkspace uses bounded Cloud search, authorizedAdmin RPCs and archive gates; numbers stay reserved. admin-reminder-schedule derives dates without clearing history. Why: protect privacy and avoid duplicate sends.
- Kanagjegji and Syneti templates share bundled date-fns locales for date formatting; never rely on Intl for these dates. Why: some browsers lack Albanian locale data and silently display English.
- All invitation templates use InvitationLocation and the existing site language context; location helpers prefer allowlisted HTTPS Google Maps URLs saved in venue/address, otherwise build search/directions URLs from those fields. Why: preserve precise existing locations without duplicate fields or billable Maps APIs.
- `invitations` and `rsvps` tables have RLS on with no anon/authenticated policies; all access goes through server functions in `src/lib/invitations.functions.ts` using the admin client loaded inside handlers. Why: no accounts, so the secret `manage_token` must never be readable via the Data API.
- Owners use `/menaxho/$token` (bearer secret); guests use `/ftesa/$category/$names/$date/$number`, with UUID routes redirecting permanently. Why: preserve private management and previously shared links.
- Guest view opens via client-side envelope, optional user-started music, directions from existing fields. Why: no extra backend settings.
- Scope homepage theme overrides to `.home-page` so guest invitation palettes stay unchanged.
- Keep the homepage backdrop in a non-interactive fixed image layer, separate from the original stationery preview; section backgrounds stay transparent with a shared readability veil so the image is continuous without changing content styles.
- Keep gallery samples in the browser-safe invitation collection module and preview them at `/preview/$style` without creating database rows; pass the selected theme to the existing creator through validated optional search parameters.
- Order requests from the preview page are stored in `order_requests` (RLS on, service_role only) via `submitOrderRequest` in `src/lib/orders.functions.ts`; no payment or pricing in-app. Why: keeps the no-account model and avoids inventing business terms.
- Optional accounts (email/Google) own invitations via `invitations.owner_id`; claiming requires the secret manage_token (`src/lib/account.functions.ts`, requireSupabaseAuth + admin client). Why: panel links stay valid while couples can recover them at `/ngjarjet`.
- AI invitation text goes through `generateInvitationText` (src/lib/ai-text.functions.ts) with gateway calls kept in `ai-text.server.ts`. Why: the API key and prompts stay server-side.
- Global invitation recovery in `/admin` uses `listAdminInvitations`, verifies the server-side ADMIN_KEY before privileged reads, and returns uncached paginated results; never expose management tokens through public listings. Why: administrators can recover client links without weakening invitation privacy.
- Business settings (WhatsApp number, pricing packages, active duration) live in `src/lib/site-config.ts`; homepage copy for all languages lives in `src/lib/i18n.tsx` (choice saved in localStorage). Why: owner can change prices/number/text in one place.
- All invitation design ids live in `src/lib/themes.ts` (classic + premium); validators import from it. Premium designs render via `PremiumInvitation` and use `invitations.cover_*` columns; couple photos are stored privately in the `event-photos` bucket, served only via short-lived signed URLs, validated server-side by magic bytes, authorized by manage_token. Event-media sections and galleries are not rendered; retain their backend functions and stored data unused, and redirect legacy album URLs to the invitation. Why: one source of truth and no public storage.
- New invitations are locked (`invitations.activated_at` NULL) until an admin confirms the bank-transfer order in `/admin`; `payment_orders` (one per invitation, `access_token` bearer for the `/pagesa/$token` payment page), `payment_settings` (single-row bank config) and `payment_audit_log` are service-role only, accessed via `src/lib/payments.functions.ts`. Order numbers come from the `next_order_number()` SQL function (sequence-backed). Emails go through `src/lib/email.server.ts` (Resend; records `not_configured` when RESEND_API_KEY is absent). Order expiry is lazy (checked on read), not a cron. Why: manual bank-transfer verification with no fake payments and no public exposure of bank details or unpaid invitations.
- Wedding reminders: client-side calendar (`calendar.ts`); push via `public/push-sw.js` + WebCrypto `web-push.server.ts`; daily job `/api/public/jobs/send-wedding-reminders`; unique `reminder_notifications(subscription_id, kind)`. Why: workerd-safe, no duplicate sends.
- Admin record deletions require server-side ADMIN_KEY validation; payment deletion atomically locks the retained invitation, and reminder deletion removes its subscription/history atomically. Why: deleting test data must not leave unpaid access or recreate reminder sends.
- Invitation categories (wedding, kanagjegji, syneti) share one `invitations` table with a `category` CHECK and per-category config rows in `category_packages`; each non-wedding category has its own `src/lib/<category>.{ts,server.ts,functions.ts,-i18n.ts}`, `.kana`/`.syneti` CSS scope, and routes under `/<category>/`. New categories must follow this pattern and never reuse another category's theme ids or price rows. Why: one data model and payment flow, fully independent visual identity and pricing per category.

- Persist the selected primary language on creation in every category; public invitations scope all translations to that saved language (legacy NULL means Albanian), never website storage. Exclude language from ordinary edit payloads. Why: shared links and later website changes must not change an invitation’s language or custom content.
- Downloads capture the rendered InvitationCard (`invitation-capture.ts`) into PDF; name connector is `invitationTexts[lang].and`, never "&". Why: download matches preview; saved language.
- Customer dashboard (`/menaxho/$token` and the components it renders) translates UI through `src/lib/dashboard-i18n.tsx` keyed by Albanian text, using the invitation's saved language; outside `DashboardLanguage` the Albanian text is shown. Why: dashboard follows the invitation without a second language setting or changing shared screens.
