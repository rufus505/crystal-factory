create table public.discord_leaderboard_state (
  id smallint primary key default 1 check (id = 1),
  message_id text,
  updated_at timestamptz not null default now()
);

alter table public.discord_leaderboard_state enable row level security;

revoke all on table public.discord_leaderboard_state from anon, authenticated;
grant all on table public.discord_leaderboard_state to service_role;
