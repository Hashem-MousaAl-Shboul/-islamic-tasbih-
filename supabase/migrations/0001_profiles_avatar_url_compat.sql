-- Store builds released before the Google sign-in fix still read and write profiles.avatar_url.
-- Keep it in step with photo_url so both old and new builds work. Additive only.
alter table public.profiles add column if not exists avatar_url text;

update public.profiles set avatar_url = photo_url where avatar_url is null and photo_url is not null;

create or replace function public.sync_profile_avatar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.photo_url := coalesce(new.photo_url, new.avatar_url);
    new.avatar_url := new.photo_url;
  elsif new.avatar_url is distinct from old.avatar_url then
    new.photo_url := new.avatar_url;
  elsif new.photo_url is distinct from old.photo_url then
    new.avatar_url := new.photo_url;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_sync_avatar on public.profiles;
create trigger profiles_sync_avatar
  before insert or update on public.profiles
  for each row execute function public.sync_profile_avatar();
