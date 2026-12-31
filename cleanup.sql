create policy remove_unused on storage.objects for delete to authenticated using (
  bucket_id='captures' and (select public.is_portfolio_owner()) and not exists (
    select 1 from public.owner_portfolio() as s(data),
      jsonb_array_elements(s.data->'projects') p
    where name in (p->>'image',p->>'mobile')
  )
);
