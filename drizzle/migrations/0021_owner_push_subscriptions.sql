CREATE TABLE public.owner_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id uuid NOT NULL REFERENCES public.invitations(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (invitation_id, endpoint)
);
ALTER TABLE public.owner_push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.owner_push_subscriptions FROM anon, authenticated;
GRANT ALL ON public.owner_push_subscriptions TO service_role;