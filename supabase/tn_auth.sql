-- Table Night: who signed in (Google) and what they played.
-- Run once in the Supabase SQL editor of the personal project (unbfxlwruokzidaisqdl).
-- Players can only write their own rows and read nothing else; read the lists in the dashboard (Table editor → export CSV).

create table if not exists public.tn_players (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  picture text,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create table if not exists public.tn_joins (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  game text not null,
  code text not null,
  seat_name text,
  at timestamptz not null default now()
);
create index if not exists tn_joins_user on public.tn_joins(user_id);

alter table public.tn_players enable row level security;
alter table public.tn_joins enable row level security;

create policy "own row insert" on public.tn_players for insert to authenticated with check (id = auth.uid());
create policy "own row update" on public.tn_players for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "own row select" on public.tn_players for select to authenticated using (id = auth.uid());   -- upsert needs it

create policy "own join insert" on public.tn_joins for insert to authenticated with check (user_id = auth.uid());

-- One row per player with how much they play, for exporting the list.
create or replace view public.tn_player_list with (security_invoker = true) as
select p.email, p.name, p.first_seen, p.last_seen,
       count(j.id) as tables_joined,
       string_agg(distinct j.game, ', ') as games
from public.tn_players p left join public.tn_joins j on j.user_id = p.id
group by p.id order by p.last_seen desc;
revoke all on public.tn_player_list from anon, authenticated;
