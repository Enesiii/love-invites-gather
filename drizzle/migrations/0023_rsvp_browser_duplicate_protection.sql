ALTER TABLE public.rsvps ADD COLUMN browser_token_hash text;
ALTER TABLE public.rsvps ADD CONSTRAINT rsvps_browser_token_hash_format CHECK (browser_token_hash IS NULL OR browser_token_hash ~ '^[0-9a-f]{64}$');
ALTER TABLE public.rsvps ADD CONSTRAINT rsvps_invitation_browser_unique UNIQUE (invitation_id, browser_token_hash);
COMMENT ON COLUMN public.rsvps.browser_token_hash IS 'SHA-256 of an invitation-specific anonymous browser cookie; NULL for legacy and manually added replies. Never exposed in guest or owner listings.';