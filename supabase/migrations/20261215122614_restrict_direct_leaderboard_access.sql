drop policy if exists
  "Leaderboard is publicly readable"
  on public.leaderboard_players;

revoke all on table public.leaderboard_players
  from anon, authenticated;
