CREATE OR REPLACE FUNCTION public.admin_manage_guest(p_invitation uuid,p_guest uuid DEFAULT NULL,p_fields jsonb DEFAULT '{}'::jsonb) RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$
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
CREATE OR REPLACE FUNCTION public.delete_admin_payment_order(p_id uuid) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$
DECLARE ord public.payment_orders;
BEGIN
 PERFORM set_config('app.admin_actor','admin-key',true);
 SELECT * INTO ord FROM public.payment_orders WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF ord.status='paid' OR ord.paid_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.payment_audit_log WHERE order_id=p_id AND (old_status='paid' OR new_status='paid')) THEN RAISE EXCEPTION 'Confirmed financial history is protected'; END IF;
 UPDATE public.invitations SET activated_at=NULL WHERE id=ord.invitation_id;
 DELETE FROM public.payment_orders WHERE id=p_id;
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.delete_admin_reminder_subscription(p_notification_id uuid) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$
DECLARE sub public.push_subscriptions;
BEGIN
 PERFORM set_config('app.admin_actor','admin-key',true);
 SELECT s.* INTO sub FROM public.push_subscriptions s JOIN public.reminder_notifications n ON n.subscription_id=s.id WHERE n.id=p_notification_id FOR UPDATE OF s;
 IF NOT FOUND THEN RETURN false; END IF;
 INSERT INTO public.admin_activity_log(actor,action,entity_type,entity_id,before_values) VALUES('admin-key','delete','push_subscriptions',sub.id::text,to_jsonb(sub)-ARRAY['endpoint','auth','p256dh']);
 UPDATE public.rsvps SET push_status='declined' WHERE id=sub.rsvp_id;
 DELETE FROM public.push_subscriptions WHERE id=sub.id;
 RETURN true;
END $$;