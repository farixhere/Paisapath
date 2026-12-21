create table public.records (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text not null check (key in ('paisapath.tx.v1', 'paisapath.loans.v1', 'paisapath.groups.v1')),
  data jsonb not null check (jsonb_typeof(data) = 'array'),
  primary key (user_id, key)
);
alter table public.records enable row level security;
create policy "own records" on public.records for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.records to authenticated;
revoke all on public.records from anon;
