ALTER TABLE public.invitations ADD COLUMN public_number text, ADD COLUMN canonical_path text;
CREATE FUNCTION public.invitation_slug(p_text text) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE s text; src text[]:=ARRAY['љ','њ','џ','ђ','ж','ћ','ч','ш','ј','ц','ю','я','щ','х','ъ','ь','ß','æ','œ','þ']; dst text[]:=ARRAY['lj','nj','dz','dj','z','c','c','s','j','c','yu','ya','sch','h','','','ss','ae','oe','th']; j integer;
BEGIN
s:=lower(p_text);
FOR j IN 1..array_length(src,1) LOOP s:=replace(s,src[j],dst[j]); END LOOP;
s:=translate(s,'абвгдезиклмнопрстуфыэđðłøı','abvgdeziklmnoprstufyed dloi');
-- Map Latin letters separately to avoid positional ambiguity.
s:=replace(replace(replace(replace(replace(replace(s,'đ','d'),'ð','d'),'ł','l'),'ø','o'),'ı','i'),'ŋ','n');
s:=normalize(s,NFKD);
s:=regexp_replace(s,'[^a-z0-9[:space:]-]','','g');
s:=trim(both '-' from regexp_replace(s,'[[:space:]-]+','-','g'));
RETURN coalesce(nullif(s,''),'ftesa');
END $$;
CREATE FUNCTION public.invitation_canonical_path(p_category text,p_one text,p_two text,p_date date,p_number text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$
SELECT '/ftesa/'||CASE p_category WHEN 'wedding' THEN 'dasme' WHEN 'kanagjegji' THEN 'kanagjegji' WHEN 'syneti' THEN 'syneti' END||'/'||public.invitation_slug(CASE WHEN p_category='wedding' THEN p_one||' dhe '||p_two ELSE p_one END)||'/'||to_char(p_date,'YYYY-MM-DD')||'/'||lower(p_number)
$$;
UPDATE public.invitations SET public_number='FD-'||to_char(created_at AT TIME ZONE 'UTC','YYYY')||'-'||CASE WHEN length(invitation_number::text)<6 THEN lpad(invitation_number::text,6,'0') ELSE invitation_number::text END;
UPDATE public.invitations SET canonical_path=public.invitation_canonical_path(category,partner_one,partner_two,event_date,public_number);
CREATE UNIQUE INDEX invitations_public_number_unique ON public.invitations(public_number);
CREATE UNIQUE INDEX invitations_canonical_path_unique ON public.invitations(canonical_path);
CREATE TABLE public.invitation_url_history(path text PRIMARY KEY,invitation_id uuid NOT NULL REFERENCES public.invitations(id) ON DELETE CASCADE,created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.invitation_url_history TO service_role;
REVOKE ALL ON public.invitation_url_history FROM anon,authenticated;
ALTER TABLE public.invitation_url_history ENABLE ROW LEVEL SECURITY;
CREATE INDEX invitation_url_history_invitation_idx ON public.invitation_url_history(invitation_id);
INSERT INTO public.invitation_url_history(path,invitation_id) SELECT canonical_path,id FROM public.invitations;
INSERT INTO public.invitation_url_history(path,invitation_id) SELECT '/ftesa/'||id::text,id FROM public.invitations;
CREATE FUNCTION public.set_invitation_public_url() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
IF TG_OP='UPDATE' THEN NEW.public_number:=OLD.public_number;
ELSE NEW.public_number:='FD-'||to_char(NEW.created_at AT TIME ZONE 'UTC','YYYY')||'-'||CASE WHEN length(NEW.invitation_number::text)<6 THEN lpad(NEW.invitation_number::text,6,'0') ELSE NEW.invitation_number::text END;
END IF;
NEW.canonical_path:=public.invitation_canonical_path(NEW.category,NEW.partner_one,NEW.partner_two,NEW.event_date,NEW.public_number);
RETURN NEW;
END $$;
CREATE TRIGGER z_invitation_public_url BEFORE INSERT OR UPDATE ON public.invitations FOR EACH ROW EXECUTE FUNCTION public.set_invitation_public_url();
CREATE FUNCTION public.record_invitation_public_url() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE linked uuid;
BEGIN
IF TG_OP='UPDATE' THEN
INSERT INTO public.invitation_url_history(path,invitation_id) VALUES(OLD.canonical_path,NEW.id) ON CONFLICT(path) DO NOTHING;
END IF;
INSERT INTO public.invitation_url_history(path,invitation_id) VALUES(NEW.canonical_path,NEW.id) ON CONFLICT(path) DO NOTHING;
SELECT invitation_id INTO linked FROM public.invitation_url_history WHERE path=NEW.canonical_path;
IF linked<>NEW.id THEN RAISE EXCEPTION 'Public URL is already reserved'; END IF;
IF TG_OP='INSERT' THEN INSERT INTO public.invitation_url_history(path,invitation_id) VALUES('/ftesa/'||NEW.id::text,NEW.id); END IF;
RETURN NEW;
END $$;
CREATE TRIGGER invitation_public_url_history AFTER INSERT OR UPDATE ON public.invitations FOR EACH ROW EXECUTE FUNCTION public.record_invitation_public_url();
REVOKE ALL ON FUNCTION public.invitation_slug(text),public.invitation_canonical_path(text,text,text,date,text),public.set_invitation_public_url(),public.record_invitation_public_url() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.invitation_slug(text),public.invitation_canonical_path(text,text,text,date,text),public.set_invitation_public_url(),public.record_invitation_public_url() TO service_role;
COMMENT ON COLUMN public.invitations.public_number IS 'Stable public identifier derived from existing invitation_number and UTC creation year, never payment order number';
COMMENT ON COLUMN public.invitations.canonical_path IS 'Automatically maintained public invitation path; previous paths retained in invitation_url_history';