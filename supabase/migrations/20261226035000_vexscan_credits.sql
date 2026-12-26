begin;
-- Only trusted backend functions may reserve credits. Never grant this RPC to clients.
create function public.reserve_ai_credits(p_user uuid, p_cost integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
 v_limit integer;
 v_admin boolean;
 v_day date := (now() at time zone 'UTC')::date;
 v_used integer;
begin
 if p_cost is null or p_cost < 1 or p_cost > 150 then return false; end if;
 select p.daily_credits,a.is_admin into v_limit,v_admin
 from public.ai_accounts a join public.ai_plans p on p.id=a.plan_id
 where a.user_id=p_user for update of a;
 if not found then return false; end if;
 if not v_admin and p_cost > v_limit then return false; end if;
 insert into public.ai_usage(user_id,usage_day,credits_used)
 values(p_user,v_day,p_cost)
 on conflict(user_id,usage_day) do update
 set credits_used=public.ai_usage.credits_used+excluded.credits_used
 where v_admin or public.ai_usage.credits_used <= v_limit-p_cost
 returning credits_used into v_used;
 return found;
end;
$$;
revoke all on function public.reserve_ai_credits(uuid,integer) from public, anon, authenticated;
grant execute on function public.reserve_ai_credits(uuid,integer) to service_role;

create function public.my_ai_credits()
returns table(plan_id text, daily_limit integer, used integer, remaining integer, unlimited boolean)
language sql stable security invoker set search_path = '' as $$
 select a.plan_id,p.daily_credits,coalesce(u.credits_used,0),
 case when a.is_admin then null else greatest(0,p.daily_credits-coalesce(u.credits_used,0)) end,
 a.is_admin
 from public.ai_accounts a join public.ai_plans p on p.id=a.plan_id
 left join public.ai_usage u on u.user_id=a.user_id and u.usage_day=(now() at time zone 'UTC')::date
 where a.user_id=(select auth.uid());
$$;
revoke all on function public.my_ai_credits() from public, anon;
grant execute on function public.my_ai_credits() to authenticated;
commit;
