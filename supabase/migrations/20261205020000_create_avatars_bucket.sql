-- 頭像（FR-PROF-02）：私有 bucket avatars，路徑為 <user_id>/avatar。
-- 由 api 函式以使用者 token 上傳與讀取（21-supabase-schema design.md「頭像存在 Supabase Storage」），
-- 政策只允許本人讀寫自己資料夾下的檔案。大小與類型另由 bucket 設定擋下。
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png']);

create policy "avatars: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: insert own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
