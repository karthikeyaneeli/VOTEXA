-- VOTEXA database schema. Run once in the Supabase SQL editor.
-- The blockchain is the only authority for eligibility and vote counts; nothing here records votes.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 80),
  wallet_address text check (wallet_address ~ '^0x[0-9a-fA-F]{40}$'),
  role text not null default 'voter' check (role in ('voter', 'admin')),
  created_at timestamptz not null default now()
);

create table public.election_metadata (
  chain_id bigint not null,
  contract_address text not null check (contract_address = lower(contract_address)),
  election_id integer not null check (election_id > 0),
  category text not null default 'General' check (char_length(category) <= 40),
  cover_image_url text check (cover_image_url ~ '^https://'),
  starts_at timestamptz not null,
  created_by uuid not null default auth.uid() references auth.users (id),
  primary key (chain_id, contract_address, election_id)
);

create table public.candidate_profiles (
  chain_id bigint not null,
  contract_address text not null check (contract_address = lower(contract_address)),
  election_id integer not null,
  candidate_id integer not null check (candidate_id between 1 and 20),
  bio text not null default '' check (char_length(bio) <= 1500),
  image_url text check (image_url ~ '^https://'),
  primary key (chain_id, contract_address, election_id, candidate_id),
  foreign key (chain_id, contract_address, election_id)
    references public.election_metadata on delete cascade
);

-- Private administration notes. The on-chain allow-list is what counts.
create table public.voter_eligibility (
  chain_id bigint not null,
  contract_address text not null check (contract_address = lower(contract_address)),
  election_id integer not null,
  wallet_address text not null check (wallet_address ~ '^0x[0-9a-fA-F]{40}$'),
  label text not null default '' check (char_length(label) <= 80),
  eligible boolean not null default true,
  tx_hash text not null check (tx_hash ~ '^0x[0-9a-fA-F]{64}$'),
  updated_at timestamptz not null default now(),
  primary key (chain_id, contract_address, election_id, wallet_address)
);

-- Sign-ins and admin actions only. Votes are deliberately never logged here.
create table public.activity_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  action text not null check (char_length(action) <= 60 and action !~* 'vote_cast'),
  details jsonb not null default '{}'::jsonb check (pg_column_size(details) <= 2000),
  created_at timestamptz not null default now()
);

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.election_metadata enable row level security;
alter table public.candidate_profiles enable row level security;
alter table public.voter_eligibility enable row level security;
alter table public.activity_logs enable row level security;

revoke all on public.profiles, public.election_metadata, public.candidate_profiles,
  public.voter_eligibility, public.activity_logs from anon, authenticated;

grant select on public.election_metadata, public.candidate_profiles to anon, authenticated;
grant select on public.profiles to authenticated;
-- Column grant: nobody can change their own role through the API.
grant update (full_name, wallet_address) on public.profiles to authenticated;
grant insert, update, delete on public.election_metadata, public.candidate_profiles to authenticated;
grant select, insert, update, delete on public.voter_eligibility to authenticated;
grant select, insert on public.activity_logs to authenticated;

create policy "read own profile or admin" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "public read elections" on public.election_metadata for select using (true);
create policy "admin adds elections" on public.election_metadata for insert to authenticated
  with check (public.is_admin() and created_by = auth.uid());
create policy "admin edits before start" on public.election_metadata for update to authenticated
  using (public.is_admin() and starts_at > now()) with check (public.is_admin());
create policy "admin deletes before start" on public.election_metadata for delete to authenticated
  using (public.is_admin() and starts_at > now());

create function public.election_editable(c bigint, a text, e integer) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.election_metadata
    where chain_id = c and contract_address = a and election_id = e and starts_at > now());
$$;

create policy "public read candidates" on public.candidate_profiles for select using (true);
create policy "admin adds candidates" on public.candidate_profiles for insert to authenticated
  with check (public.is_admin() and public.election_editable(chain_id, contract_address, election_id));
create policy "admin edits candidates" on public.candidate_profiles for update to authenticated
  using (public.is_admin() and public.election_editable(chain_id, contract_address, election_id))
  with check (public.is_admin() and public.election_editable(chain_id, contract_address, election_id));
create policy "admin deletes candidates" on public.candidate_profiles for delete to authenticated
  using (public.is_admin() and public.election_editable(chain_id, contract_address, election_id));

create policy "admin manages eligibility" on public.voter_eligibility for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "insert own activity" on public.activity_logs for insert to authenticated
  with check (user_id = auth.uid());
create policy "read own activity or admin" on public.activity_logs for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- After registering your own account, make yourself admin:
-- update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'you@example.com');

-- Give a profile to any account that registered before this script was run.
insert into public.profiles (id, full_name)
  select id, left(coalesce(raw_user_meta_data ->> 'full_name', ''), 80) from auth.users
  on conflict (id) do nothing;
