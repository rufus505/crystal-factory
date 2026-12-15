create table public.official_announcements (
  id uuid primary key default gen_random_uuid(),
  title_ja text not null check (char_length(btrim(title_ja)) between 1 and 120),
  title_en text not null check (char_length(btrim(title_en)) between 1 and 120),
  body_ja text not null check (char_length(btrim(body_ja)) between 1 and 5000),
  body_en text not null check (char_length(btrim(body_en)) between 1 and 5000),
  category text not null default 'update'
    check (category in ('update', 'maintenance', 'event', 'important')),
  is_important boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index official_announcements_published_at_idx
  on public.official_announcements (published_at desc)
  where published_at is not null;

alter table public.official_announcements enable row level security;

revoke all on table public.official_announcements from anon, authenticated;
grant select on table public.official_announcements to anon, authenticated;

create policy "Published official announcements are publicly readable"
  on public.official_announcements
  for select
  to anon, authenticated
  using (published_at is not null and published_at <= now());

grant all on table public.official_announcements to service_role;
