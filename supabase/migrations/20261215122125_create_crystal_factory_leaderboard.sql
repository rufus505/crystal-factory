create table public.leaderboard_players (
  id bigint generated always as identity primary key,
  guest_id uuid not null unique,
  player_name text not null
    check (char_length(btrim(player_name)) between 1 and 20),
  total_crystals bigint not null default 0
    check (total_crystals >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index leaderboard_players_total_crystals_idx
  on public.leaderboard_players (total_crystals desc, updated_at asc);

alter table public.leaderboard_players enable row level security;

revoke all on table public.leaderboard_players from anon, authenticated;
grant select on table public.leaderboard_players to anon, authenticated;

create policy "Leaderboard is publicly readable"
  on public.leaderboard_players
  for select
  to anon, authenticated
  using (true);

grant all on table public.leaderboard_players to service_role;
grant usage, select on sequence public.leaderboard_players_id_seq to service_role;
