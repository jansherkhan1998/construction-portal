-- Restrict Site Engineer report and media visibility to their own work.
-- Keep the existing six-table BuildTrack architecture; add uploader ownership to dpr_media.
alter table public.dpr_media
  add column if not exists uploaded_by uuid references public.profiles(id) on delete set null;

-- Current production check found no existing DPR/media rows; this also backfills linked legacy assets if present.
update public.dpr_media m
set uploaded_by = r.author_id
from public.daily_progress_reports r
where m.dpr_id = r.id
  and m.uploaded_by is null;

-- Prevent the same author from creating more than one DPR for a site on a given date.
alter table public.daily_progress_reports
  add constraint daily_progress_reports_site_date_author_key
  unique (site_id, report_date, author_id);

drop policy if exists "BuildTrack report read" on public.daily_progress_reports;
drop policy if exists "BuildTrack report insert" on public.daily_progress_reports;
drop policy if exists "BuildTrack report update" on public.daily_progress_reports;
drop policy if exists "BuildTrack report delete" on public.daily_progress_reports;

create policy "BuildTrack report read own or management"
on public.daily_progress_reports for select to authenticated
using (
  public.is_approved_admin()
  or public.is_approved_manager()
  or (author_id = (select auth.uid()) and public.has_site_access(site_id))
);

create policy "BuildTrack report create assigned"
on public.daily_progress_reports for insert to authenticated
with check (
  author_id = (select auth.uid())
  and public.has_site_access(site_id)
  and (
    public.is_approved_admin()
    or public.is_approved_manager()
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'site_engineer'
        and p.status = 'approved'
    )
  )
);

create policy "BuildTrack report update own or management"
on public.daily_progress_reports for update to authenticated
using (
  public.is_approved_admin()
  or public.is_approved_manager()
  or (author_id = (select auth.uid()) and public.has_site_access(site_id))
)
with check (
  public.is_approved_admin()
  or public.is_approved_manager()
  or (author_id = (select auth.uid()) and public.has_site_access(site_id))
);

create policy "BuildTrack report delete management"
on public.daily_progress_reports for delete to authenticated
using (
  public.has_site_access(site_id)
  and (public.is_approved_admin() or public.is_approved_manager())
);

drop policy if exists "BuildTrack media read" on public.dpr_media;
drop policy if exists "BuildTrack media insert" on public.dpr_media;
drop policy if exists "BuildTrack media update" on public.dpr_media;
drop policy if exists "BuildTrack media delete" on public.dpr_media;

create policy "BuildTrack media read own or management"
on public.dpr_media for select to authenticated
using (
  public.has_site_access(site_id)
  and (
    public.is_approved_admin()
    or public.is_approved_manager()
    or uploaded_by = (select auth.uid())
    or (
      media_type = 'raw'
      and dpr_id is not null
      and exists (
        select 1 from public.daily_progress_reports r
        where r.id = dpr_media.dpr_id
          and r.author_id = (select auth.uid())
          and r.site_id = dpr_media.site_id
      )
    )
  )
);

create policy "BuildTrack media insert authorized uploader"
on public.dpr_media for insert to authenticated
with check (
  uploaded_by = (select auth.uid())
  and public.has_site_access(site_id)
  and (
    public.is_approved_admin()
    or (public.is_approved_manager() and media_type = 'raw' and dpr_id is not null)
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'site_engineer'
        and p.status = 'approved'
        and (
          media_type in ('image','video')
          or (
            media_type = 'raw'
            and dpr_id is not null
            and exists (
              select 1 from public.daily_progress_reports r
              where r.id = dpr_media.dpr_id
                and r.author_id = (select auth.uid())
                and r.site_id = dpr_media.site_id
            )
          )
        )
    )
  )
);

create policy "BuildTrack media update authorized"
on public.dpr_media for update to authenticated
using (
  public.has_site_access(site_id)
  and (
    public.is_approved_admin()
    or (public.is_approved_manager() and media_type = 'raw')
    or (uploaded_by = (select auth.uid()) and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'site_engineer'
        and p.status = 'approved'
    ))
  )
)
with check (
  uploaded_by = (select auth.uid())
  and public.has_site_access(site_id)
  and (
    public.is_approved_admin()
    or (public.is_approved_manager() and media_type = 'raw')
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'site_engineer'
        and p.status = 'approved'
    )
  )
);

create policy "BuildTrack media delete authorized"
on public.dpr_media for delete to authenticated
using (
  public.has_site_access(site_id)
  and (
    public.is_approved_admin()
    or (public.is_approved_manager() and media_type = 'raw')
    or (
      uploaded_by = (select auth.uid())
      and exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid())
          and p.role = 'site_engineer'
          and p.status = 'approved'
      )
    )
  )
);

create index if not exists daily_progress_reports_author_id_idx
  on public.daily_progress_reports(author_id);
create index if not exists daily_progress_reports_site_id_idx
  on public.daily_progress_reports(site_id);
create index if not exists dpr_media_uploaded_by_idx
  on public.dpr_media(uploaded_by);
create index if not exists dpr_media_dpr_id_idx
  on public.dpr_media(dpr_id);
create index if not exists dpr_media_site_id_idx
  on public.dpr_media(site_id);
