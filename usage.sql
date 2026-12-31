create or replace function public.portfolio_usage() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('database',pg_database_size(current_database()),'images',coalesce(sum((metadata->>'size')::bigint),0),'files',count(*)) from storage.objects where bucket_id='captures';
$$;
revoke all on function public.portfolio_usage() from public,anon,authenticated;
grant execute on function public.portfolio_usage() to service_role;
