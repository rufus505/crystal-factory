-- CRYSTAL FACTORY cloud-save storage
-- Apply this migration to the Supabase project before enabling client sync.

create table if not exists public.cloud_saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  save_data jsonb not null,
  save_revision bigint not null default 1 check (save_revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cloud_saves_save_data_is_object
    check (jsonb_typeof(save_data) = 'object')
);

alter table public.cloud_saves enable row level security;

-- Anonymous Supabase Auth users receive the authenticated database role.
drop policy if exists "Users can read their own cloud save" on public.cloud_saves;
create policy "Users can read their own cloud save"
  on public.cloud_saves
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own cloud save" on public.cloud_saves;
create policy "Users can create their own cloud save"
  on public.cloud_saves
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own cloud save" on public.cloud_saves;
create policy "Users can update their own cloud save"
  on public.cloud_saves
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.cloud_saves to authenticated;
revoke all on public.cloud_saves from anon;

create or replace function public.set_cloud_saves_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_cloud_saves_updated_at on public.cloud_saves;
create trigger set_cloud_saves_updated_at
  before update on public.cloud_saves
  for each row
  execute function public.set_cloud_saves_updated_at();
