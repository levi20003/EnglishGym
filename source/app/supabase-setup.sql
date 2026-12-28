-- English Gym: account storage. Paste into Supabase > SQL Editor and press Run. Safe to run twice.
create table if not exists public.eg_docs (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check (char_length(id) between 1 and 80),
  data jsonb not null check (octet_length(data::text) <= 600000),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.eg_docs enable row level security;
revoke all on public.eg_docs from anon, public;
grant select, insert, update, delete on public.eg_docs to authenticated;
drop policy if exists "own rows" on public.eg_docs;
create policy "own rows" on public.eg_docs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Lets a signed-in person delete their own account, and nobody else's.
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
