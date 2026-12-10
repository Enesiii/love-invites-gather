CREATE OR REPLACE FUNCTION public.admin_workspace(p_q text DEFAULT '', p_category text DEFAULT '', p_package text DEFAULT '', p_status text DEFAULT '', p_test text DEFAULT '', p_archived boolean DEFAULT false, p_offset integer DEFAULT 0) RETURNS jsonb LANGUAGE sql SET search_path=public AS $$
WITH all_rows AS (
 SELECT i.*, o.status AS order_status,o.package AS order_package,o.amount,o.customer_name,o.customer_email,o.customer_phone,o.order_number,
 CASE WHEN i.archived_at IS NOT NULL THEN 'archived' WHEN i.closed_at IS NOT NULL THEN 'paused' WHEN i.activated_at IS NOT NULL THEN CASE WHEN i.event_date+30<CURRENT_DATE THEN 'expired' ELSE 'active' END WHEN o.status='pending_payment' AND o.expires_at<now() THEN 'expired' ELSE coalesce(o.status,'draft') END AS display_status
 FROM public.invitations i LEFT JOIN public.payment_orders o ON o.invitation_id=i.id
), filtered AS (
 SELECT * FROM all_rows WHERE (archived_at IS NOT NULL)=p_archived AND (p_category='' OR category=p_category) AND (p_package='' OR order_package=p_package) AND (p_status='' OR display_status=p_status OR (p_status='paid' AND order_status='paid')) AND (p_test='' OR is_test=(p_test='test')) AND (p_q='' OR strpos(lower(concat_ws(' ',partner_one,partner_two,venue,address,id::text,invitation_number::text,customer_name,customer_email,customer_phone,order_number)),lower(p_q))>0)
), page AS (SELECT id FROM filtered ORDER BY created_at DESC,id LIMIT 50 OFFSET greatest(0,p_offset))
SELECT jsonb_build_object('ids',coalesce((SELECT jsonb_agg(id) FROM page),'[]'::jsonb),'count',(SELECT count(*) FROM filtered),'stats',jsonb_build_object('total',(SELECT count(*) FROM all_rows),'active',(SELECT count(*) FROM all_rows WHERE display_status='active'),'pending',(SELECT count(*) FROM all_rows WHERE display_status='pending_payment'),'paid',(SELECT count(*) FROM public.payment_orders WHERE status='paid'),'expired',(SELECT count(*) FROM all_rows WHERE display_status='expired'),'archived',(SELECT count(*) FROM all_rows WHERE archived_at IS NOT NULL),'wedding',(SELECT count(*) FROM all_rows WHERE category='wedding'),'kanagjegji',(SELECT count(*) FROM all_rows WHERE category='kanagjegji'),'syneti',(SELECT count(*) FROM all_rows WHERE category='syneti'),'classic',(SELECT count(*) FROM all_rows WHERE order_package='classic'),'premium',(SELECT count(*) FROM all_rows WHERE order_package='premium'),'revenue',coalesce((SELECT sum(amount) FROM public.payment_orders WHERE status='paid' AND currency='EUR'),0)))
$$;
REVOKE ALL ON FUNCTION public.admin_workspace(text,text,text,text,text,boolean,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_workspace(text,text,text,text,text,boolean,integer) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_manage_guest(p_invitation uuid,p_guest uuid,p_fields jsonb) RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$
DECLARE result uuid;
BEGIN
 PERFORM set_config('app.admin_actor','admin-key',true);
 PERFORM id FROM public.invitations WHERE id=p_invitation FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Invitation not found'; END IF;
 IF p_guest IS NULL THEN
 INSERT INTO public.rsvps(invitation_id,guest_name,attending,guest_count,approval,note) VALUES(p_invitation,p_fields->>'guest_name',(p_fields->>'attending')::boolean,(p_fields->>'guest_count')::integer,p_fields->>'approval',p_fields->>'note') RETURNING id INTO result;
 ELSE
 UPDATE public.rsvps SET guest_name=p_fields->>'guest_name',attending=(p_fields->>'attending')::boolean,guest_count=(p_fields->>'guest_count')::integer,approval=p_fields->>'approval',note=p_fields->>'note' WHERE id=p_guest AND invitation_id=p_invitation RETURNING id INTO result;
 IF result IS NULL THEN RAISE EXCEPTION 'Guest not found'; END IF;
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.admin_manage_guest(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_manage_guest(uuid,uuid,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_manage_template(p_theme text,p_active boolean) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 PERFORM set_config('app.admin_actor','admin-key',true);
 UPDATE public.admin_template_settings SET active=p_active,updated_at=now() WHERE theme=p_theme;
 IF NOT FOUND THEN RAISE EXCEPTION 'Template not found'; END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.admin_manage_template(text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_manage_template(text,boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_remove_media(p_invitation uuid,p_media uuid) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$
DECLARE media public.event_photos;
BEGIN
 PERFORM set_config('app.admin_actor','admin-key',true);
 SELECT * INTO media FROM public.event_photos WHERE id=p_media AND invitation_id=p_invitation FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Media not found'; END IF;
 DELETE FROM public.event_photos WHERE id=media.id AND invitation_id=p_invitation;
 IF media.path LIKE p_invitation::text||'/%' AND NOT EXISTS(SELECT 1 FROM public.invitations WHERE cover_path=media.path) AND NOT EXISTS(SELECT 1 FROM public.event_photos WHERE path=media.path) THEN INSERT INTO public.admin_file_cleanup(invitation_id,paths) VALUES(p_invitation,ARRAY[media.path]); END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.admin_remove_media(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_media(uuid,uuid) TO service_role;
CREATE TRIGGER admin_event_photos_activity AFTER INSERT OR UPDATE OR DELETE ON public.event_photos FOR EACH ROW EXECUTE FUNCTION public.record_admin_activity();