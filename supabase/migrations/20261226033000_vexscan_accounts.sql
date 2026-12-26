begin;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text check (char_length(display_name) <= 80),
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update(display_name) on public.profiles to authenticated;
create policy profile_read on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profile_edit on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create table public.ai_plans (
 id text primary key,
 daily_credits integer not null check (daily_credits >= 0)
);
insert into public.ai_plans values ('free',30),('pro',150);
create table public.ai_accounts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 plan_id text not null default 'free' references public.ai_plans(id),
 is_admin boolean not null default false
);
alter table public.ai_plans enable row level security;
alter table public.ai_accounts enable row level security;
revoke all on public.ai_plans, public.ai_accounts from anon, authenticated;
grant select on public.ai_plans, public.ai_accounts to authenticated;
create policy plans_read on public.ai_plans for select to authenticated using (true);
create policy account_read on public.ai_accounts for select to authenticated using ((select auth.uid()) = user_id);

create function public.vexscan_new_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 insert into public.profiles(id) values (new.id) on conflict do nothing;
 insert into public.ai_accounts(user_id) values (new.id) on conflict do nothing;
 return new;
end;
$$;
revoke all on function public.vexscan_new_account() from public, anon, authenticated;
create trigger vexscan_account_created after insert on auth.users
for each row execute function public.vexscan_new_account();
insert into public.profiles(id) select id from auth.users on conflict do nothing;
insert into public.ai_accounts(user_id) select id from auth.users on conflict do nothing;

create table public.ai_usage (
 user_id uuid not null references auth.users(id) on delete cascade,
 usage_day date not null,
 credits_used integer not null default 0 check (credits_used >= 0),
 primary key(user_id, usage_day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;
create policy usage_read on public.ai_usage for select to authenticated using ((select auth.uid()) = user_id);
commit;
