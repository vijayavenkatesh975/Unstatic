begin;
create table projects(id uuid primary key, data jsonb not null);
create table categories(id text primary key);
create table project_screenshots(id uuid primary key references projects on delete cascade, data jsonb not null);
create table website_health_checks(id uuid primary key references projects on delete cascade, data jsonb not null);
create table project_analytics(id bigint generated always as identity primary key, project uuid references projects on delete cascade, day date default current_date);
create index on project_analytics(project,day);
create table admin_settings(id text primary key,data jsonb);
do $$ declare t text; begin
foreach t in array array['projects','categories','project_screenshots','website_health_checks','project_analytics','admin_settings'] loop
execute format('alter table public.%I enable row level security', t);
execute format('revoke all on public.%I from anon,authenticated',t);
execute format('grant all on public.%I to service_role',t);
end loop;
end $$;
insert into storage.buckets(id,name,public) values ('captures','captures',false);
commit;

create or replace function save_portfolio(state jsonb) returns void language plpgsql as $$
declare p jsonb;
begin
insert into admin_settings values ('portfolio',state) on conflict(id) do update set data=excluded.data;
delete from categories;
insert into categories select jsonb_array_elements_text(state->'categories');
delete from projects where id not in (select (value->>'id')::uuid from jsonb_array_elements(state->'projects'));
for p in select value from jsonb_array_elements(state->'projects') loop
insert into projects values ((p->>'id')::uuid,p) on conflict(id) do update set data=excluded.data;
insert into project_screenshots values ((p->>'id')::uuid,jsonb_build_object('desktop',p->'image','mobile',p->'mobile')) on conflict(id) do update set data=excluded.data;
insert into website_health_checks values ((p->>'id')::uuid,jsonb_build_object('status',p->'status','checked',p->'checked')) on conflict(id) do update set data=excluded.data;
end loop;
end $$;
revoke execute on function save_portfolio(jsonb) from public,anon,authenticated;
grant execute on function save_portfolio(jsonb) to service_role;
