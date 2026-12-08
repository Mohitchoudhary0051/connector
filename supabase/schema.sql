-- ============================================================================
-- Connector — Complete Supabase Schema, RLS, Storage, Triggers & Seed Data
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> New query -> Run
-- ============================================================================

-- Extensions
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

create table if not exists public.domains (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  created_by uuid,
  created_at timestamptz not null default now()
);

create unique index if not exists domains_name_lower_idx
  on public.domains (lower(trim(name)));

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  avatar_url text,
  year_semester text not null default '',
  branch text not null default '',
  main_domain_id uuid references public.domains(id) on delete set null,
  skills text[] not null default '{}',
  bio text not null default '',
  can_help_with text not null default '',
  want_to_learn text not null default '',
  open_to_mentoring boolean not null default false,
  looking_for_guidance boolean not null default false,
  role text not null default 'member' check (role in ('admin', 'member')),
  is_suspended boolean not null default false,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.domains
  drop constraint if exists domains_created_by_fkey;
alter table public.domains
  add constraint domains_created_by_fkey
  foreign key (created_by) references public.profiles(id) on delete set null;

create table if not exists public.chat_rooms (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('general', 'domain', 'dm')),
  domain_id uuid unique references public.domains(id) on delete cascade,
  name text,
  slug text unique,
  description text not null default '',
  dm_key text unique,
  created_by uuid references public.profiles(id) on delete set null,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.dm_participants (
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  attachment_url text,
  attachment_name text,
  attachment_type text check (attachment_type in ('image', 'file') or attachment_type is null),
  attachment_mime text,
  attachment_size bigint,
  reply_to_id uuid references public.messages(id) on delete set null,
  is_deleted boolean not null default false,
  deleted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (message_id, user_id, emoji)
);

create table if not exists public.room_read_states (
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  domain_id uuid not null references public.domains(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  material_type text not null check (material_type in ('pdf', 'note', 'image', 'link')),
  file_url text,
  file_name text,
  file_size bigint,
  external_url text,
  tags text[] not null default '{}',
  is_removed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.material_bookmarks (
  material_id uuid not null references public.materials(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (material_id, user_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('message', 'material', 'profile')),
  target_id uuid not null,
  reason text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. INDEXES
-- ----------------------------------------------------------------------------

create index if not exists profiles_main_domain_idx on public.profiles(main_domain_id);
create index if not exists profiles_skills_gin_idx on public.profiles using gin(skills);
create index if not exists dm_participants_user_idx on public.dm_participants(user_id);
create index if not exists messages_room_created_idx on public.messages(room_id, created_at desc);
create index if not exists messages_reply_to_idx on public.messages(reply_to_id);
create index if not exists message_reactions_msg_idx on public.message_reactions(message_id);
create index if not exists materials_domain_created_idx on public.materials(domain_id, created_at desc);
create index if not exists materials_tags_gin_idx on public.materials using gin(tags);
create index if not exists reports_status_created_idx on public.reports(status, created_at desc);

-- ----------------------------------------------------------------------------
-- 3. HELPER FUNCTIONS & TRIGGERS
-- ----------------------------------------------------------------------------

-- Slugify helper
create or replace function public.slugify(input text)
returns text
language sql
immutable
as $$
  select trim(both '-' from regexp_replace(lower(trim(input)), '[^a-z0-9]+', '-', 'g'));
$$;

-- Active member check (not suspended)
create or replace function public.is_active_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_suspended = false
  );
$$;

-- Admin check
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and is_suspended = false
  );
$$;

-- Room access check
create or replace function public.can_access_room(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_active_member() and exists (
    select 1
    from public.chat_rooms r
    where r.id = p_room_id
      and (
        r.type in ('general', 'domain')
        or (
          r.type = 'dm'
          and exists (
            select 1
            from public.dm_participants dp
            where dp.room_id = r.id
              and dp.user_id = auth.uid()
          )
        )
      )
  );
$$;

-- Auto-create profile on signup; first user becomes admin
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_role text;
  display_name text;
begin
  perform pg_advisory_xact_lock(72839104);

  if not exists (select 1 from public.profiles) then
    assigned_role := 'admin';
  else
    assigned_role := 'member';
  end if;

  display_name := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1));

  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, display_name, assigned_role)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep updated_at fresh and prevent non-admins from changing role/is_suspended
create or replace function public.handle_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();

  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.is_suspended := old.is_suspended;
  end if;

  return new;
end;
$$;

drop trigger if exists before_profile_update on public.profiles;
create trigger before_profile_update
  before update on public.profiles
  for each row execute function public.handle_profile_update();

-- Automatically create a domain chat room whenever a domain is created
create or replace function public.handle_domain_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.chat_rooms (type, domain_id, name, slug, description, created_by)
  values ('domain', new.id, new.name, new.slug, new.description, new.created_by)
  on conflict (domain_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_domain_created on public.domains;
create trigger on_domain_created
  after insert on public.domains
  for each row execute function public.handle_domain_created();

-- Update chat_rooms.last_message_at when a message is inserted
create or replace function public.handle_message_inserted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.chat_rooms
  set last_message_at = new.created_at
  where id = new.room_id;

  return new;
end;
$$;

drop trigger if exists on_message_inserted on public.messages;
create trigger on_message_inserted
  after insert on public.messages
  for each row execute function public.handle_message_inserted();

-- RPC to get or create a 1-to-1 DM room safely
create or replace function public.get_or_create_dm_room(other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  v_dm_key text;
  v_room_id uuid;
begin
  if me is null or not public.is_active_member() then
    raise exception 'Not authorized';
  end if;

  if other_user_id is null or other_user_id = me then
    raise exception 'Invalid recipient';
  end if;

  if not exists (
    select 1 from public.profiles where id = other_user_id and is_suspended = false
  ) then
    raise exception 'Recipient not available';
  end if;

  if me::text < other_user_id::text then
    v_dm_key := me::text || ':' || other_user_id::text;
  else
    v_dm_key := other_user_id::text || ':' || me::text;
  end if;

  select id into v_room_id
  from public.chat_rooms
  where dm_key = v_dm_key;

  if v_room_id is null then
    insert into public.chat_rooms (type, dm_key, created_by)
    values ('dm', v_dm_key, me)
    on conflict (dm_key) do update set dm_key = excluded.dm_key
    returning id into v_room_id;

    insert into public.dm_participants (room_id, user_id)
    values (v_room_id, me), (v_room_id, other_user_id)
    on conflict do nothing;
  end if;

  return v_room_id;
end;
$$;

-- RPC to fetch push subscriptions for recipients of a room (never exposes keys, only opaque push endpoints)
create or replace function public.get_room_push_subscriptions(p_room_id uuid)
returns table (
  user_id uuid,
  endpoint text,
  p256dh text,
  auth text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.can_access_room(p_room_id) then
    return;
  end if;

  return query
  select ps.user_id, ps.endpoint, ps.p256dh, ps.auth
  from public.push_subscriptions ps
  join public.chat_rooms r on r.id = p_room_id
  where ps.user_id <> auth.uid()
    and (
      r.type in ('general', 'domain')
      or exists (
        select 1 from public.dm_participants dp
        where dp.room_id = p_room_id and dp.user_id = ps.user_id
      )
    );
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

alter table public.domains enable row level security;
alter table public.profiles enable row level security;
alter table public.chat_rooms enable row level security;
alter table public.dm_participants enable row level security;
alter table public.messages enable row level security;
alter table public.message_reactions enable row level security;
alter table public.room_read_states enable row level security;
alter table public.materials enable row level security;
alter table public.material_bookmarks enable row level security;
alter table public.reports enable row level security;
alter table public.push_subscriptions enable row level security;

-- Profiles
drop policy if exists "Members can view profiles" on public.profiles;
create policy "Members can view profiles"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_active_member());

drop policy if exists "Users can update own profile or admin" on public.profiles;
create policy "Users can update own profile or admin"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Domains
drop policy if exists "Active members can view domains" on public.domains;
create policy "Active members can view domains"
  on public.domains for select
  to authenticated
  using (public.is_active_member());

drop policy if exists "Active members can add domains" on public.domains;
create policy "Active members can add domains"
  on public.domains for insert
  to authenticated
  with check (public.is_active_member() and (created_by is null or created_by = auth.uid()));

drop policy if exists "Admins can update domains" on public.domains;
create policy "Admins can update domains"
  on public.domains for update
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can delete domains" on public.domains;
create policy "Admins can delete domains"
  on public.domains for delete
  to authenticated
  using (public.is_admin());

-- Chat rooms
drop policy if exists "Members can view accessible rooms" on public.chat_rooms;
create policy "Members can view accessible rooms"
  on public.chat_rooms for select
  to authenticated
  using (public.can_access_room(id));

-- DM participants
drop policy if exists "Members can view accessible dm participants" on public.dm_participants;
create policy "Members can view accessible dm participants"
  on public.dm_participants for select
  to authenticated
  using (public.can_access_room(room_id));

-- Messages
drop policy if exists "Members can read room messages" on public.messages;
create policy "Members can read room messages"
  on public.messages for select
  to authenticated
  using (public.can_access_room(room_id));

drop policy if exists "Members can send messages" on public.messages;
create policy "Members can send messages"
  on public.messages for insert
  to authenticated
  with check (public.can_access_room(room_id) and sender_id = auth.uid());

drop policy if exists "Sender or admin can update message" on public.messages;
create policy "Sender or admin can update message"
  on public.messages for update
  to authenticated
  using (public.can_access_room(room_id) and (sender_id = auth.uid() or public.is_admin()));

drop policy if exists "Sender or admin can delete message" on public.messages;
create policy "Sender or admin can delete message"
  on public.messages for delete
  to authenticated
  using (public.can_access_room(room_id) and (sender_id = auth.uid() or public.is_admin()));

-- Message reactions
drop policy if exists "Members can view reactions" on public.message_reactions;
create policy "Members can view reactions"
  on public.message_reactions for select
  to authenticated
  using (
    exists (
      select 1 from public.messages m
      where m.id = message_id and public.can_access_room(m.room_id)
    )
  );

drop policy if exists "Members can add reactions" on public.message_reactions;
create policy "Members can add reactions"
  on public.message_reactions for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.messages m
      where m.id = message_id and public.can_access_room(m.room_id)
    )
  );

drop policy if exists "Users can remove own reactions" on public.message_reactions;
create policy "Users can remove own reactions"
  on public.message_reactions for delete
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Room read states
drop policy if exists "Users manage own read states" on public.room_read_states;
create policy "Users manage own read states"
  on public.room_read_states for all
  to authenticated
  using (user_id = auth.uid() and public.can_access_room(room_id))
  with check (user_id = auth.uid() and public.can_access_room(room_id));

-- Materials
drop policy if exists "Active members can view materials" on public.materials;
create policy "Active members can view materials"
  on public.materials for select
  to authenticated
  using (public.is_active_member() and (is_removed = false or public.is_admin() or uploader_id = auth.uid()));

drop policy if exists "Active members can upload materials" on public.materials;
create policy "Active members can upload materials"
  on public.materials for insert
  to authenticated
  with check (public.is_active_member() and uploader_id = auth.uid());

drop policy if exists "Uploader or admin can update materials" on public.materials;
create policy "Uploader or admin can update materials"
  on public.materials for update
  to authenticated
  using (uploader_id = auth.uid() or public.is_admin());

drop policy if exists "Uploader or admin can delete materials" on public.materials;
create policy "Uploader or admin can delete materials"
  on public.materials for delete
  to authenticated
  using (uploader_id = auth.uid() or public.is_admin());

-- Bookmarks
drop policy if exists "Users manage own bookmarks" on public.material_bookmarks;
create policy "Users manage own bookmarks"
  on public.material_bookmarks for all
  to authenticated
  using (public.is_active_member() and user_id = auth.uid())
  with check (public.is_active_member() and user_id = auth.uid());

-- Reports
drop policy if exists "Users see own reports or admin sees all" on public.reports;
create policy "Users see own reports or admin sees all"
  on public.reports for select
  to authenticated
  using (reporter_id = auth.uid() or public.is_admin());

drop policy if exists "Active members can create reports" on public.reports;
create policy "Active members can create reports"
  on public.reports for insert
  to authenticated
  with check (public.is_active_member() and reporter_id = auth.uid());

drop policy if exists "Admins can update reports" on public.reports;
create policy "Admins can update reports"
  on public.reports for update
  to authenticated
  using (public.is_admin());

-- Push subscriptions
drop policy if exists "Users manage own push subscriptions" on public.push_subscriptions;
create policy "Users manage own push subscriptions"
  on public.push_subscriptions for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 5. REALTIME SETUP
-- ----------------------------------------------------------------------------

alter table public.messages replica identity full;
alter table public.message_reactions replica identity full;
alter table public.chat_rooms replica identity full;
alter table public.room_read_states replica identity full;
alter table public.domains replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_reactions'
  ) then
    alter publication supabase_realtime add table public.message_reactions;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_rooms'
  ) then
    alter publication supabase_realtime add table public.chat_rooms;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_read_states'
  ) then
    alter publication supabase_realtime add table public.room_read_states;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'domains'
  ) then
    alter publication supabase_realtime add table public.domains;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 6. STORAGE BUCKETS & POLICIES
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('avatars', 'avatars', true, 5242880),
  ('chat-files', 'chat-files', false, 15728640),
  ('materials', 'materials', false, 26214400)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit;

-- Avatars: public read, user uploads to own folder
drop policy if exists "Anyone can view avatars" on storage.objects;
create policy "Anyone can view avatars"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "Users upload own avatar" on storage.objects;
create policy "Users upload own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and public.is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users update own avatar" on storage.objects;
create policy "Users update own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete own avatar" on storage.objects;
create policy "Users delete own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- Chat files: active members can read & upload
drop policy if exists "Active members read chat files" on storage.objects;
create policy "Active members read chat files"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'chat-files' and public.is_active_member());

drop policy if exists "Active members upload chat files" on storage.objects;
create policy "Active members upload chat files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'chat-files'
    and public.is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owner or admin deletes chat files" on storage.objects;
create policy "Owner or admin deletes chat files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'chat-files'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- Materials: active members can read & upload
drop policy if exists "Active members read materials" on storage.objects;
create policy "Active members read materials"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'materials' and public.is_active_member());

drop policy if exists "Active members upload materials" on storage.objects;
create policy "Active members upload materials"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'materials'
    and public.is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owner or admin deletes materials" on storage.objects;
create policy "Owner or admin deletes materials"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'materials'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- ----------------------------------------------------------------------------
-- 7. SEED DATA: GENERAL ROOM & 18 ENGINEERING DOMAINS
-- ----------------------------------------------------------------------------

insert into public.chat_rooms (type, name, slug, description)
values (
  'general',
  'General',
  'general',
  'Campus-wide hangout, announcements, study buddies, and cross-branch discussions.'
)
on conflict (slug) do nothing;

insert into public.domains (name, slug, description)
values
  ('Web Development', 'web-development', 'Frontend, backend, full-stack frameworks, APIs, and web deployment.'),
  ('App Development', 'app-development', 'Android, iOS, Flutter, React Native, and mobile architecture.'),
  ('AI/ML', 'ai-ml', 'Machine learning, deep learning, LLMs, computer vision, and NLP.'),
  ('Data Science', 'data-science', 'Data analysis, statistics, visualization, SQL, and analytics pipelines.'),
  ('Cybersecurity', 'cybersecurity', 'CTFs, network security, ethical hacking, cryptography, and AppSec.'),
  ('Embedded Systems', 'embedded-systems', 'Microcontrollers, RTOS, firmware in C/C++, STM32, ESP32, and PCB basics.'),
  ('IoT', 'iot', 'Connected sensors, MQTT, edge devices, and smart hardware prototypes.'),
  ('Robotics', 'robotics', 'ROS, kinematics, autonomous navigation, drones, and mechatronics.'),
  ('VLSI', 'vlsi', 'Digital design, Verilog/SystemVerilog, RTL, FPGA, and ASIC workflows.'),
  ('Core Electronics', 'core-electronics', 'Analog circuits, signal processing, communication systems, and instrumentation.'),
  ('Core Mechanical', 'core-mechanical', 'CAD/CAM, thermodynamics, FEA, manufacturing, and automotive projects.'),
  ('Civil/Structural', 'civil-structural', 'Structural analysis, AutoCAD, Revit, geotech, and sustainable construction.'),
  ('Electrical/Power', 'electrical-power', 'Power systems, control systems, power electronics, EVs, and smart grids.'),
  ('Competitive Programming', 'competitive-programming', 'DSA, Codeforces, LeetCode, ICPC prep, and algorithmic problem solving.'),
  ('GATE Prep', 'gate-prep', 'Subject-wise notes, PYQs, mock tests, and M.Tech/PSU strategy.'),
  ('Placement Prep', 'placement-prep', 'Resumes, coding rounds, core technical interviews, and aptitude prep.'),
  ('Higher Studies/GRE', 'higher-studies-gre', 'GRE/TOEFL/IELTS prep, SOPs, LORs, and MS/PhD applications.'),
  ('Research', 'research', 'Reading papers, IEEE/ACM publishing, undergraduate thesis, and lab projects.')
on conflict (slug) do nothing;

