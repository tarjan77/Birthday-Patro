-- Run once in the Supabase SQL editor. Never put a service-role key in the browser.
create table if not exists public.events (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  constraint valid_payload check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) < 500000)
);
create index if not exists events_user_id_idx on public.events(user_id);
alter table public.events enable row level security;
revoke all on public.events from anon;
grant select, insert, update, delete on public.events to authenticated;
create policy "Read own events" on public.events for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own events" on public.events for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own events" on public.events for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own events" on public.events for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.delete_own_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
