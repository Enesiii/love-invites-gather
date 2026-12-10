CREATE OR REPLACE FUNCTION public.invitation_slug(p_text text) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE s text; src text[]:=ARRAY['љ','њ','џ','ђ','ж','ћ','ч','ш','ј','ц','ю','я','щ','х','ъ','ь','ß','æ','œ','þ']; dst text[]:=ARRAY['lj','nj','dz','dj','z','c','c','s','j','c','yu','ya','sch','h','','','ss','ae','oe','th']; j integer;
BEGIN
s:=normalize(lower(p_text),NFKD);
FOR j IN 1..array_length(src,1) LOOP s:=replace(s,src[j],dst[j]); END LOOP;
s:=translate(s,'абвгдезиклмнопрстуфыэ','abvgdeziklmnoprstufye');
s:=replace(replace(replace(replace(replace(replace(s,'đ','d'),'ð','d'),'ł','l'),'ø','o'),'ı','i'),'ŋ','n');
s:=regexp_replace(s,'[^a-z0-9[:space:]-]','','g');
s:=trim(both '-' from regexp_replace(s,'[[:space:]-]+','-','g'));
RETURN coalesce(nullif(s,''),'ftesa');
END $$;
REVOKE ALL ON FUNCTION public.invitation_slug(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.invitation_slug(text) TO service_role;