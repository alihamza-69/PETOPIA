-- =============================================================================
-- PETOPIA — Migration 00003: Storage Buckets & Access Policies
-- Validates file size (5 MB max) and image MIME types only
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('pet-images', 'pet-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('vendor-images', 'vendor-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- pet-images (private; path prefix = <auth.uid()>/filename)
create policy "Owners read own pet images"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'pet-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );

create policy "Owners upload own pet images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'pet-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Owners update own pet images"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'pet-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'pet-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Owners delete own pet images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'pet-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );

-- product-images (public read; path prefix = <auth.uid()>/filename)
create policy "Public can read product images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'product-images');

create policy "Vendors upload own product images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (
      public.current_vendor_id() is not null
      or public.is_admin()
    )
  );

create policy "Vendors update own product images"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'product-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  )
  with check (
    bucket_id = 'product-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );

create policy "Vendors delete own product images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'product-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );

-- vendor-images (public read; path prefix = <auth.uid()>/filename)
create policy "Public can read vendor images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'vendor-images');

create policy "Vendors upload own branding images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'vendor-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Vendors update own branding images"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'vendor-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  )
  with check (
    bucket_id = 'vendor-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );

create policy "Vendors delete own branding images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'vendor-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );
