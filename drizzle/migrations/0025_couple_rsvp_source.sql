ALTER TABLE public.rsvps ADD COLUMN source text NOT NULL DEFAULT 'main' CHECK (source IN ('main', 'couple'));
ALTER TABLE public.rsvps ADD CONSTRAINT couple_rsvp_max_two CHECK (source <> 'couple' OR guest_count BETWEEN 0 AND 2);
COMMENT ON COLUMN public.rsvps.source IS 'Public RSVP link variant; both main and couple responses belong to the original invitation_id. Existing replies remain main.';