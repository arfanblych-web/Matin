create extension if not exists pgcrypto;
create table if not exists public.profiles(id uuid primary key references auth.users(id) on delete cascade,username text unique not null check(username ~ '^[a-z0-9_]{3,24}$'),display_name text not null,bio text default '',avatar_url text,created_at timestamptz default now());
create table if not exists public.conversations(id uuid primary key default gen_random_uuid(),title text not null default 'گفتگوی خصوصی',type text not null default 'private' check(type in('private','group')),created_by uuid references public.profiles(id),created_at timestamptz default now());
create table if not exists public.conversation_members(conversation_id uuid references public.conversations(id) on delete cascade,user_id uuid references public.profiles(id) on delete cascade,role text default 'member',last_read_at timestamptz,primary key(conversation_id,user_id));
create table if not exists public.messages(id uuid primary key default gen_random_uuid(),conversation_id uuid not null references public.conversations(id) on delete cascade,sender_id uuid not null references public.profiles(id),content text not null default '',reply_to uuid references public.messages(id),file_name text,file_url text,created_at timestamptz default now(),edited_at timestamptz,deleted_at timestamptz,check(content<>'' or file_url is not null));
create index if not exists msg_conv_time on public.messages(conversation_id,created_at);
create or replace function public.is_conversation_member(cid uuid) returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from public.conversation_members where conversation_id=cid and user_id=auth.uid())$$;
create or replace function public.new_profile() returns trigger language plpgsql security definer set search_path=public as $$begin insert into public.profiles(id,username,display_name) values(new.id,lower(coalesce(new.raw_user_meta_data->>'username','user_'||substr(new.id::text,1,8))),coalesce(nullif(new.raw_user_meta_data->>'display_name',''),split_part(new.email,'@',1)));return new;end$$;
drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup after insert on auth.users for each row execute procedure public.new_profile();
create or replace function public.create_private_conversation(other_user uuid) returns uuid language plpgsql security definer set search_path=public as $$declare cid uuid;begin if auth.uid() is null or other_user=auth.uid() then raise exception 'کاربر نامعتبر';end if;select c.id into cid from public.conversations c where c.type='private' and public.is_conversation_member(c.id) and exists(select 1 from public.conversation_members m where m.conversation_id=c.id and m.user_id=other_user) and (select count(*) from public.conversation_members m where m.conversation_id=c.id)=2 limit 1;if cid is not null then return cid;end if;insert into public.conversations(type,created_by) values('private',auth.uid()) returning id into cid;insert into public.conversation_members values(cid,auth.uid(),'member',null),(cid,other_user,'member',null);return cid;end$$;
alter table public.profiles enable row level security;alter table public.conversations enable row level security;alter table public.conversation_members enable row level security;alter table public.messages enable row level security;
create policy "profiles authenticated read" on public.profiles for select to authenticated using(true);
create policy "profile owner update" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy "conversation members read" on public.conversations for select to authenticated using(public.is_conversation_member(id));
create policy "create conversation" on public.conversations for insert to authenticated with check(created_by=auth.uid());
create policy "members read members" on public.conversation_members for select to authenticated using(public.is_conversation_member(conversation_id));
create policy "creator add self" on public.conversation_members for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from public.conversations c where c.id=conversation_id and c.created_by=auth.uid()));
create policy "member own read state" on public.conversation_members for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "members read messages" on public.messages for select to authenticated using(public.is_conversation_member(conversation_id));
create policy "member send own message" on public.messages for insert to authenticated with check(sender_id=auth.uid() and public.is_conversation_member(conversation_id));
create policy "author edit own message" on public.messages for update to authenticated using(sender_id=auth.uid() and public.is_conversation_member(conversation_id)) with check(sender_id=auth.uid() and public.is_conversation_member(conversation_id));
grant select on public.profiles,public.conversations,public.conversation_members,public.messages to authenticated;
grant update(display_name,username,bio,avatar_url) on public.profiles to authenticated;
grant insert on public.conversations,public.conversation_members,public.messages to authenticated;
grant update on public.conversation_members,public.messages to authenticated;
grant execute on function public.create_private_conversation(uuid) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('avatars','avatars',true,2097152,array['image/png','image/jpeg','image/webp']),('chat-files','chat-files',false,5242880,array['image/png','image/jpeg','image/webp','image/gif','application/pdf','text/plain']) on conflict(id) do nothing;
create policy "avatar public read" on storage.objects for select to public using(bucket_id='avatars');
create policy "avatar owner upload" on storage.objects for insert to authenticated with check(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "chat file owner upload" on storage.objects for insert to authenticated with check(bucket_id='chat-files' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "chat file owner read" on storage.objects for select to authenticated using(bucket_id='chat-files' and (storage.foldername(name))[1]=auth.uid()::text);
do $$begin alter publication supabase_realtime add table public.messages;exception when duplicate_object then null;end$$;


-- وضعیت خواندن و تایپ لحظه‌ای
create table if not exists public.typing_status(
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 is_typing boolean not null default false,
 updated_at timestamptz not null default now(),
 primary key(conversation_id,user_id)
);
alter table public.typing_status enable row level security;
drop policy if exists "members read typing" on public.typing_status;
create policy "members read typing" on public.typing_status for select to authenticated using(public.is_conversation_member(conversation_id));
drop policy if exists "members write own typing" on public.typing_status;
create policy "members write own typing" on public.typing_status for all to authenticated using(user_id=auth.uid() and public.is_conversation_member(conversation_id)) with check(user_id=auth.uid() and public.is_conversation_member(conversation_id));
grant select,insert,update,delete on public.typing_status to authenticated;
do $$begin alter publication supabase_realtime add table public.typing_status;exception when duplicate_object then null;end$$;


create or replace function public.create_group_conversation(group_title text,usernames text[]) returns uuid
language plpgsql security definer set search_path=public as $$
declare cid uuid; uname text; uid uuid;
begin
 if auth.uid() is null then raise exception 'ابتدا وارد شوید'; end if;
 if length(trim(group_title))<2 or length(group_title)>60 then raise exception 'نام گروه نامعتبر است'; end if;
 if coalesce(array_length(usernames,1),0)<1 or array_length(usernames,1)>49 then raise exception 'تعداد اعضا باید بین ۱ تا ۴۹ باشد'; end if;
 insert into public.conversations(title,type,created_by) values(trim(group_title),'group',auth.uid()) returning id into cid;
 insert into public.conversation_members(conversation_id,user_id,role) values(cid,auth.uid(),'admin');
 foreach uname in array usernames loop
   select id into uid from public.profiles where username=lower(trim(uname));
   if uid is null then raise exception 'کاربری با نام % پیدا نشد',uname; end if;
   if uid<>auth.uid() then insert into public.conversation_members(conversation_id,user_id,role) values(cid,uid,'member') on conflict do nothing; end if;
 end loop;
 return cid;
end $$;
grant execute on function public.create_group_conversation(text,text[]) to authenticated;


-- فایل خصوصی فقط برای اعضای گفتگویی که پیام پیوست را دارد قابل امضا/خواندن است.
drop policy if exists "chat file owner read" on storage.objects;
drop policy if exists "chat files conversation members read" on storage.objects;
create policy "chat files conversation members read" on storage.objects for select to authenticated
using(bucket_id='chat-files' and exists(
 select 1 from public.messages m
 where m.file_url=storage.objects.name
 and public.is_conversation_member(m.conversation_id)
));
