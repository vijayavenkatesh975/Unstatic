create schema if not exists portfolio_private;
revoke all on schema portfolio_private from public,anon,authenticated;
create table portfolio_private.owner(email text primary key);
create function public.is_portfolio_owner() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u join portfolio_private.owner o on lower(u.email)=o.email
 where u.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null);
$$;
revoke all on function public.is_portfolio_owner() from public;
grant execute on function public.is_portfolio_owner() to authenticated,anon;
create function public.published_capture(filename text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.projects where data->>'published'='true' and coalesce(data->>'archived','false')<>'true'
 and filename in (data->>'image',data->>'mobile'));
$$;
grant execute on function public.published_capture(text) to anon,authenticated;
create policy read_images on storage.objects for select to anon,authenticated using
(bucket_id='captures' and (public.published_capture(name) or (select public.is_portfolio_owner())));
create policy upload_images on storage.objects for insert to authenticated with check
(bucket_id='captures' and (select public.is_portfolio_owner()));
update storage.buckets set file_size_limit=4194304,allowed_mime_types=array['image/jpeg','image/webp','image/png'] where id='captures';
create function public.gallery() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('admin',false,'events','[]'::jsonb,'categories','[]'::jsonb,'projects',coalesce(jsonb_agg(
 (select jsonb_object_agg(key,value) from jsonb_each(p) where key=any(array['id','url','title','description','published','category','tags','icon','featured','created','status','checked','embed','image','mobile']))
 ||jsonb_build_object('clicks',(select count(*) from public.project_analytics a where a.project=(p->>'id')::uuid)) order by n),'[]'::jsonb))
 from public.admin_settings s cross join lateral jsonb_array_elements(s.data->'projects') with ordinality t(p,n)
 where s.id='portfolio' and p->>'published'='true' and coalesce(p->>'archived','false')<>'true';
$$;
grant execute on function public.gallery() to anon,authenticated;
create function public.track_open(item uuid) returns void language sql security definer set search_path='' as $$
 insert into public.project_analytics(project) select id from public.projects where id=item and data->>'published'='true' and coalesce(data->>'archived','false')<>'true';
$$;
grant execute on function public.track_open(uuid) to anon,authenticated;
create function public.owner_portfolio() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_portfolio_owner() then raise insufficient_privilege; end if;
 return (select data || jsonb_build_object('admin',true,'usage',public.portfolio_usage(),'events',coalesce((select jsonb_agg(jsonb_build_object('day',day,'project',project) order by id) from public.project_analytics),'[]'::jsonb)) from public.admin_settings where id='portfolio');
end $$;
create function public.owner_save(payload jsonb,expected_revision bigint) returns void language plpgsql security definer set search_path='' as $$
declare current_revision bigint;
begin
 if not public.is_portfolio_owner() then raise insufficient_privilege; end if;
 select coalesce((data->>'revision')::bigint,0) into current_revision from public.admin_settings where id='portfolio' for update;
 if expected_revision is distinct from current_revision then raise exception 'Portfolio changed. Reload and retry.'; end if;
 if jsonb_typeof(payload->'projects') is distinct from 'array' or jsonb_typeof(payload->'categories') is distinct from 'array' then raise exception 'Invalid data'; end if;
 perform public.save_portfolio(jsonb_build_object('revision',current_revision+1,'projects',payload->'projects','categories',payload->'categories'));
end $$;
revoke all on function public.owner_portfolio(),public.owner_save(jsonb,bigint) from public,anon;
grant execute on function public.owner_portfolio(),public.owner_save(jsonb,bigint) to authenticated;
