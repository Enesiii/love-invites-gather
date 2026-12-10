CREATE OR REPLACE FUNCTION public.admin_delete_test_invitations(p_ids uuid[],p_confirm text,p_note text DEFAULT '') RETURNS integer LANGUAGE plpgsql SET search_path=public AS $$
DECLARE inv public.invitations; paths_to_remove text[]; n integer:=0;
BEGIN
 IF p_confirm NOT IN ('DELETE INVITATIONS','DELETE TEST INVITATIONS') OR cardinality(p_ids)<1 OR cardinality(p_ids)>100 THEN RAISE EXCEPTION 'Explicit confirmation required'; END IF;
 PERFORM set_config('app.admin_actor','admin-key',true); PERFORM set_config('app.admin_note',p_note,true);
 PERFORM id FROM public.invitations WHERE id=ANY(p_ids) ORDER BY id FOR UPDATE;
 PERFORM id FROM public.payment_orders WHERE invitation_id=ANY(p_ids) FOR UPDATE;
 IF (SELECT count(*) FROM public.invitations WHERE id=ANY(p_ids))<>cardinality(p_ids) THEN RAISE EXCEPTION 'Selection changed; refresh'; END IF;
 IF EXISTS(SELECT 1 FROM public.invitations WHERE id=ANY(p_ids) AND archived_at IS NULL) THEN RAISE EXCEPTION 'Only archived invitations may be permanently deleted'; END IF;
 IF EXISTS(SELECT 1 FROM public.payment_orders WHERE invitation_id=ANY(p_ids) AND (status='paid' OR paid_at IS NOT NULL)) OR EXISTS(SELECT 1 FROM public.admin_activity_log WHERE entity_type='payment_orders' AND (before_values->>'invitation_id'=ANY(ARRAY(SELECT x::text FROM unnest(p_ids)x)) OR after_values->>'invitation_id'=ANY(ARRAY(SELECT x::text FROM unnest(p_ids)x))) AND (before_values->>'status'='paid' OR after_values->>'status'='paid')) THEN RAISE EXCEPTION 'Paid financial records are protected; use the separate payment workflow'; END IF;
 FOR inv IN SELECT * FROM public.invitations WHERE id=ANY(p_ids) LOOP
  SELECT array_agg(DISTINCT path) INTO paths_to_remove FROM (SELECT inv.cover_path AS path WHERE inv.cover_path IS NOT NULL UNION ALL SELECT path FROM public.event_photos WHERE invitation_id=inv.id) p WHERE path LIKE inv.id::text||'/%' AND NOT EXISTS(SELECT 1 FROM public.event_photos e WHERE e.path=p.path AND e.invitation_id<>inv.id) AND NOT EXISTS(SELECT 1 FROM public.invitations i WHERE i.cover_path=p.path AND i.id<>inv.id);
  IF coalesce(cardinality(paths_to_remove),0)>0 THEN INSERT INTO public.admin_file_cleanup(invitation_id,paths) VALUES(inv.id,paths_to_remove); END IF;
  DELETE FROM public.invitations WHERE id=inv.id; n:=n+1;
 END LOOP;
 RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.admin_delete_test_invitations(uuid[],text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_test_invitations(uuid[],text,text) TO service_role;