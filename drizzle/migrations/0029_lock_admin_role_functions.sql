REVOKE EXECUTE ON FUNCTION public.claim_initial_admin() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon, authenticated;
COMMENT ON FUNCTION public.claim_initial_admin() IS 'DEPRECATED: the first administrator is already assigned; new administrators are added by the backend only.';