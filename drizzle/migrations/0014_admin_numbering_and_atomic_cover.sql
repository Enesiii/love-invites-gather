CREATE OR REPLACE FUNCTION public.admin_numbering_info() RETURNS jsonb LANGUAGE plpgsql SET search_path=public AS $$
DECLARE last_n bigint; called boolean;
BEGIN
 SELECT last_value,is_called INTO last_n,called FROM public.order_number_seq;
 RETURN jsonb_build_object('invitation_next',(SELECT next_value FROM public.invitation_number_counter WHERE id=true),'invitation_highest',(SELECT coalesce(max(invitation_number),0) FROM public.invitations),'invitation_reserved',(SELECT coalesce(max(number),0) FROM public.invitation_number_history),'order_current',last_n,'order_next',CASE WHEN called THEN last_n+1 ELSE last_n END,'order_highest',(SELECT coalesce(max(split_part(order_number,'-',3)::bigint),0) FROM public.payment_orders),'order_year',to_char(now(),'YYYY'));
END $$;
CREATE OR REPLACE FUNCTION public.next_order_number() RETURNS text LANGUAGE plpgsql SET search_path=public AS $$
DECLARE n bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(918273645);
 n:=nextval('public.order_number_seq');
 IF n>999999 THEN RAISE EXCEPTION 'Order numbering capacity reached'; END IF;
 RETURN 'FD-'||to_char(now(),'YYYY')||'-'||lpad(n::text,6,'0');
END $$;
CREATE OR REPLACE FUNCTION public.admin_set_next_order_number(p_next bigint,p_confirm text,p_note text DEFAULT '') RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$
DECLARE current_n bigint; highest bigint; called boolean;
BEGIN
 IF p_confirm<>'CHANGE NEXT NUMBER' THEN RAISE EXCEPTION 'Explicit confirmation required'; END IF;
 PERFORM pg_advisory_xact_lock(918273645);
 SELECT last_value,is_called INTO current_n,called FROM public.order_number_seq;
 SELECT coalesce(max(split_part(order_number,'-',3)::bigint),0) INTO highest FROM public.payment_orders;
 IF p_next<=highest OR p_next<=current_n OR p_next<1 OR p_next>999999 THEN RAISE EXCEPTION 'Order numbers cannot be reused; choose an unused future number'; END IF;
 PERFORM setval('public.order_number_seq',p_next,false);
 INSERT INTO public.admin_activity_log(actor,action,entity_type,entity_id,before_values,after_values,note) VALUES('admin-key','numbering_change','order_sequence','order_number_seq',jsonb_build_object('current',current_n),jsonb_build_object('next',p_next),p_note);
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.admin_save_invitation(p_id uuid,p_revision bigint,p_fields jsonb,p_note text DEFAULT '',p_order jsonb DEFAULT NULL,p_cover jsonb DEFAULT NULL) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$
DECLARE previous_path text; new_path text;
BEGIN
 SELECT cover_path INTO previous_path FROM public.invitations WHERE id=p_id FOR UPDATE;
 PERFORM public.admin_update_invitation(p_id,p_revision,p_fields,p_note,p_order);
 IF p_cover IS NOT NULL THEN
  new_path:=p_cover->>'path';
  IF new_path IS NOT NULL AND new_path NOT LIKE p_id::text||'/cover-%' THEN RAISE EXCEPTION 'Photo does not belong to this invitation'; END IF;
  UPDATE public.invitations SET cover_path=new_path WHERE id=p_id;
  IF previous_path IS NOT NULL AND previous_path IS DISTINCT FROM new_path AND previous_path LIKE p_id::text||'/%' AND NOT EXISTS(SELECT 1 FROM public.event_photos WHERE path=previous_path) AND NOT EXISTS(SELECT 1 FROM public.invitations WHERE cover_path=previous_path AND id<>p_id) THEN INSERT INTO public.admin_file_cleanup(invitation_id,paths) VALUES(p_id,ARRAY[previous_path]); END IF;
 END IF;
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.admin_payment_transition(p_id uuid,p_action text,p_expires timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SET search_path=public AS $$
DECLARE ord public.payment_orders; new_status text;
BEGIN
 PERFORM set_config('app.admin_actor','admin-key',true);
 SELECT * INTO ord FROM public.payment_orders WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
 IF p_action='confirm' THEN
  IF ord.status='paid' THEN RETURN jsonb_build_object('already',true); END IF;
  IF ord.status<>'pending_payment' THEN RAISE EXCEPTION 'Order is not pending payment'; END IF;
  UPDATE public.payment_orders SET status='paid',paid_at=now(),confirmed_by='admin' WHERE id=p_id;
  UPDATE public.invitations SET activated_at=coalesce(activated_at,now()) WHERE id=ord.invitation_id;
  new_status:='paid';
 ELSE
  IF ord.status='paid' THEN RAISE EXCEPTION 'Paid orders are protected'; END IF;
  IF p_action='cancel' THEN new_status:='cancelled'; ELSIF p_action='reactivate' AND p_expires IS NOT NULL THEN new_status:='pending_payment'; ELSE RAISE EXCEPTION 'Invalid action'; END IF;
  UPDATE public.payment_orders SET status=new_status,expires_at=CASE WHEN p_action='reactivate' THEN p_expires ELSE expires_at END WHERE id=p_id;
 END IF;
 INSERT INTO public.payment_audit_log(order_id,old_status,new_status,actor,note) VALUES(p_id,ord.status,new_status,'admin','Manual administrator action');
 RETURN jsonb_build_object('already',false);
END $$;
REVOKE ALL ON FUNCTION public.admin_numbering_info(),public.next_order_number(),public.admin_set_next_order_number(bigint,text,text),public.admin_save_invitation(uuid,bigint,jsonb,text,jsonb,jsonb),public.admin_payment_transition(uuid,text,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_numbering_info(),public.next_order_number(),public.admin_set_next_order_number(bigint,text,text),public.admin_save_invitation(uuid,bigint,jsonb,text,jsonb,jsonb),public.admin_payment_transition(uuid,text,timestamptz) TO service_role;