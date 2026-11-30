--admin side, paste this whole file into supabase > SQL Editor and run it once
--only accounts with role admin in app_metadata get through, users cant edit app_metadata themselves so nobody can make themselves admin

create or replace function public.is_admin()
returns boolean
language sql stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
$$;

--every account and how many songs it has, for the admin user list
create or replace function public.admin_list_users()
returns table (id uuid, email text, created_at timestamptz, songs bigint)
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only';
  end if;
  return query
    select u.id, u.email::text, u.created_at, count(s.id)
    from auth.users u left join public.songs s on s.user_id = u.id
    group by u.id
    order by u.created_at desc;
end;
$$;

--deletes the account, their songs rows go with it since songs.user_id is on delete cascade
create or replace function public.admin_delete_user(target uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only';
  end if;
  if target = auth.uid() then
    raise exception 'you cant delete your own account from here';
  end if;
  delete from auth.users where id = target;
end;
$$;

--only logged in users can even call these, and the functions still check for admin
revoke execute on function public.admin_list_users() from public, anon;
revoke execute on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;

--admins can see and remove anyones songs, normal users still only get their own
create policy "admins read all songs" on public.songs for select to authenticated using (public.is_admin());
create policy "admins delete any song" on public.songs for delete to authenticated using (public.is_admin());
create policy "admins read all midi" on storage.objects for select to authenticated using (bucket_id = 'midi' and public.is_admin());
create policy "admins delete any midi" on storage.objects for delete to authenticated using (bucket_id = 'midi' and public.is_admin());

--make yourself admin: put your email in, run just this line, then log out and back in on the site
--update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role": "admin"}' where email = 'your email here';
