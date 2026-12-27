-- =====================================================
--  FutureSync — Supabase Database Schema
--  Run this in the Supabase SQL Editor after creating
--  your project at https://supabase.com/dashboard
-- =====================================================

-- Goals
create table if not exists goals (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade not null,
  title      text not null,
  progress   int default 0 check (progress >= 0 and progress <= 100),
  created_at timestamptz default now()
);

-- Tasks (linked optionally to a Goal)
create table if not exists tasks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade not null,
  goal_id    uuid references goals(id) on delete set null,
  title      text not null,
  completed  boolean default false,
  created_at timestamptz default now()
);

-- Habits (linked optionally to a Goal)
create table if not exists habits (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade not null,
  goal_id    uuid references goals(id) on delete set null,
  title      text not null,
  streak     int default 0,
  checked    boolean default false,
  created_at timestamptz default now()
);

-- Safe relationship migrations for existing deployments
alter table tasks  add column if not exists goal_id uuid references goals(id) on delete set null;
alter table habits add column if not exists goal_id uuid references goals(id) on delete set null;

-- Study topics
create table if not exists study_topics (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade not null,
  title      text not null,
  category   text default 'General',
  progress   int default 0 check (progress >= 0 and progress <= 100),
  review_due text default 'Today',
  created_at timestamptz default now()
);

-- Fitness workouts
create table if not exists workouts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade not null,
  activity   text not null,
  duration   int not null,
  intensity  text default 'Moderate',
  logged_at  timestamptz default now()
);

-- Finance expenses
create table if not exists expenses (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade not null,
  title      text not null,
  amount     numeric(10,2) not null,
  category   text default 'General',
  created_at timestamptz default now()
);

-- User profile / settings
create table if not exists profiles (
  id                  uuid primary key references auth.users(id) on delete cascade,
  username            text unique,
  name                text,
  energy              int default 75,
  sleep               numeric(3,1) default 7.0,
  savings             numeric(12,2) default 0,
  monthly_burn        numeric(10,2) default 2100,
  study_minutes_today int default 0,
  sprints_completed   int default 0,
  xp                  int default 0,
  created_at          timestamptz default now()
);

-- Safe migrations for existing deployments
alter table profiles add column if not exists username text unique;
alter table profiles add column if not exists study_minutes_today int default 0;
alter table profiles add column if not exists sprints_completed int default 0;
alter table profiles add column if not exists xp int default 0;

-- Daily Progress Records (for historical analytics & activity calendar)
create table if not exists progress_records (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references auth.users(id) on delete cascade not null,
  record_date     date not null,
  actions         int default 0,
  xp_earned       int default 0,
  tasks_completed int default 0,
  habits_checked  int default 0,
  study_minutes   int default 0,
  workouts        int default 0,
  goals_updated   int default 0,
  expenses_logged int default 0,
  score           int default 0 check (score >= 0 and score <= 100),
  updated_at      timestamptz default now(),
  unique (user_id, record_date)
);

-- ─── Row Level Security ───
alter table goals            enable row level security;
alter table tasks            enable row level security;
alter table habits           enable row level security;
alter table study_topics     enable row level security;
alter table workouts         enable row level security;
alter table expenses         enable row level security;
alter table profiles         enable row level security;
alter table progress_records enable row level security;

-- Policies: users can only access their own data
create policy "own_goals"            on goals            for all using (auth.uid() = user_id);
create policy "own_tasks"            on tasks            for all using (auth.uid() = user_id);
create policy "own_habits"           on habits           for all using (auth.uid() = user_id);
create policy "own_study_topics"     on study_topics     for all using (auth.uid() = user_id);
create policy "own_workouts"         on workouts         for all using (auth.uid() = user_id);
create policy "own_expenses"         on expenses         for all using (auth.uid() = user_id);
create policy "own_profile"          on profiles         for all using (auth.uid() = id);
create policy "own_progress_records" on progress_records for all using (auth.uid() = user_id);

-- ─── Auto-create profile on signup ───
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, username, name)
  values (
    new.id,
    new.raw_user_meta_data->>'username',
    new.raw_user_meta_data->>'name'
  );
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
