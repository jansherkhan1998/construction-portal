alter table public.dpr_media drop constraint if exists dpr_media_media_type_check;
alter table public.dpr_media add constraint dpr_media_media_type_check check (media_type = any (array['image'::text, 'video'::text, 'raw'::text]));
