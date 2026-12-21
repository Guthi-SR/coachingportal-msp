create table public.portal_dfbnet_games (
 owner_id uuid not null references auth.users(id) on delete cascade,
 game_key text not null check (length(game_key) between 1 and 40),
 game_date date not null,
 game_status text not null,
 home_team text not null default '',
 away_team text not null default '',
 sr_id text, sra1_id text, sra2_id text, off_id text, pate_id text,
 updated_at timestamptz not null default now(),
 primary key (owner_id, game_key)
);
alter table public.portal_dfbnet_games enable row level security;
revoke all on public.portal_dfbnet_games from anon, authenticated;
grant select,insert,update on public.portal_dfbnet_games to authenticated;
create policy dfbnet_read on public.portal_dfbnet_games for select to authenticated
 using (owner_id=(select auth.uid()) and public.portal_is_admin((select auth.uid())));
create policy dfbnet_insert on public.portal_dfbnet_games for insert to authenticated
 with check (owner_id=(select auth.uid()) and public.portal_is_admin((select auth.uid())));
create policy dfbnet_update on public.portal_dfbnet_games for update to authenticated
 using (owner_id=(select auth.uid()) and public.portal_is_admin((select auth.uid())))
 with check (owner_id=(select auth.uid()) and public.portal_is_admin((select auth.uid())));
