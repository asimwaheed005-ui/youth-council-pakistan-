-- Members may upload/replace/delete files only inside media/avatars/<their user id>/
drop policy if exists "media: member avatar upload" on storage.objects;
drop policy if exists "media: member avatar update" on storage.objects;
drop policy if exists "media: member avatar delete" on storage.objects;

create policy "media: member avatar upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = 'avatars'
              and (storage.foldername(name))[2] = auth.uid()::text);
create policy "media: member avatar update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'avatars'
         and (storage.foldername(name))[2] = auth.uid()::text);
create policy "media: member avatar delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'avatars'
         and (storage.foldername(name))[2] = auth.uid()::text);
