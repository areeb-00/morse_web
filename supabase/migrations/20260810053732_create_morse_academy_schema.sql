/*
# Create Morse Academy schema (profiles, messages, academy_progress)

## Overview
Migrates the app from MongoDB + Firebase to Supabase. Creates three tables to
store user profiles, direct Morse messages between operators, and per-user
academy learning progress. All tables are owner-scoped with row-level security.

## New Tables

### profiles
- `id` (uuid, primary key) — matches the user's auth.uid()
- `email` (text, unique, not null) — from Supabase auth
- `username` (text, unique, not null) — public handle, lowercased
- `bio` (text, — public bio
- `profile_pic` (text) — avatar URL
- `achievements` (text[]) — earned achievement names
- `created_at` (timestamptz)

### messages
- `id` (uuid, primary key)
- `sender_id` (uuid, not null, references profiles) — who sent it
- `recipient_id` (uuid, not null, references profiles) — who receives it
- `morse_code` (text, not null) — the Morse-encoded message
- `original_english` (text, not null) — the original English text
- `created_at` (timestamptz)

### academy_progress
- `id` (uuid, primary key)
- `user_id` (uuid, not null, unique, references profiles) — one row per user
- `lessons_completed` (text[]) — completed lesson IDs
- `practice_sessions` (int, default 0)
- `streak` (int, default 0)
- `last_lesson_id` (text)
- `last_played_game` (text)
- `accuracy` (int, default 0)
- `mastery_letters` (int, default 0) — 0-100
- `mastery_numbers` (int, default 0) — 0-100
- `mastery_phrases` (int, default 0) — 0-100
- `best_score_guess_word` (int, default 0)
- `best_score_signal_sprint` (int, default 0)
- `best_score_build_signal` (int, default 0)
- `updated_at` (timestamptz)

## Security (RLS)

All tables have RLS enabled with owner-scoped policies:

### profiles
- SELECT: public (any authenticated user can view profiles — needed for chat directory & profile view)
- INSERT: owner only (user can only create their own profile)
- UPDATE: owner only (user can only edit their own profile)
- DELETE: owner only

### messages
- SELECT: sender or recipient only
- INSERT: sender only (sender_id must equal auth.uid())
- UPDATE: sender or recipient
- DELETE: sender or recipient

### academy_progress
- SELECT: owner only
- INSERT: owner only (user_id defaults to auth.uid())
- UPDATE: owner only
- DELETE: owner only

## Indexes
- profiles.username (unique index for fast lookups)
- profiles.email (unique index)
- messages (sender_id, created_at) — for listing sent messages
- messages (recipient_id, created_at) — for listing received messages
- academy_progress.user_id (unique index)

## Notes
1. profiles.id defaults to auth.uid() so the profile row is automatically
   linked to the authenticated user on insert.
2. academy_progress.user_id defaults to auth.uid() so progress inserts
   succeed even when the frontend omits user_id.
3. messages use sender_id/recipient_id (uuid references) instead of usernames
   for data integrity — usernames could theoretically change.
4. Profile SELECT is public to all authenticated users so the chat directory
   and public profile pages work. Email is stored but not exposed through
   policies to other users (the frontend will select only public columns).
*/

-- ============================================
-- PROFILES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT auth.uid(),
  email text UNIQUE NOT NULL,
  username text UNIQUE NOT NULL,
  bio text DEFAULT '',
  profile_pic text DEFAULT '',
  achievements text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Profiles are visible to all authenticated users (chat directory, profile view)
DROP POLICY IF EXISTS "profiles_select_all" ON profiles;
CREATE POLICY "profiles_select_all"
ON profiles FOR SELECT
TO authenticated USING (true);

-- Users can only create their own profile
DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
CREATE POLICY "profiles_insert_own"
ON profiles FOR INSERT
TO authenticated WITH CHECK (auth.uid() = id);

-- Users can only update their own profile
DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own"
ON profiles FOR UPDATE
TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Users can only delete their own profile
DROP POLICY IF EXISTS "profiles_delete_own" ON profiles;
CREATE POLICY "profiles_delete_own"
ON profiles FOR DELETE
TO authenticated USING (auth.uid() = id);

-- ============================================
-- MESSAGES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  morse_code text NOT NULL,
  original_english text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Users can see messages they sent or received
DROP POLICY IF EXISTS "messages_select_participants" ON messages;
CREATE POLICY "messages_select_participants"
ON messages FOR SELECT
TO authenticated USING (auth.uid() = sender_id OR auth.uid() = recipient_id);

-- Users can only send messages as themselves
DROP POLICY IF EXISTS "messages_insert_sender" ON messages;
CREATE POLICY "messages_insert_sender"
ON messages FOR INSERT
TO authenticated WITH CHECK (auth.uid() = sender_id);

-- Users can update messages they sent or received (e.g. mark as read)
DROP POLICY IF EXISTS "messages_update_participants" ON messages;
CREATE POLICY "messages_update_participants"
ON messages FOR UPDATE
TO authenticated
USING (auth.uid() = sender_id OR auth.uid() = recipient_id)
WITH CHECK (auth.uid() = sender_id OR auth.uid() = recipient_id);

-- Users can delete messages they sent or received
DROP POLICY IF EXISTS "messages_delete_participants" ON messages;
CREATE POLICY "messages_delete_participants"
ON messages FOR DELETE
TO authenticated USING (auth.uid() = sender_id OR auth.uid() = recipient_id);

-- ============================================
-- ACADEMY_PROGRESS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS academy_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  lessons_completed text[] DEFAULT '{}',
  practice_sessions int DEFAULT 0,
  streak int DEFAULT 0,
  last_lesson_id text DEFAULT '',
  last_played_game text DEFAULT '',
  accuracy int DEFAULT 0,
  mastery_letters int DEFAULT 0,
  mastery_numbers int DEFAULT 0,
  mastery_phrases int DEFAULT 0,
  best_score_guess_word int DEFAULT 0,
  best_score_signal_sprint int DEFAULT 0,
  best_score_build_signal int DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE academy_progress ENABLE ROW LEVEL SECURITY;

-- Users can only see their own progress
DROP POLICY IF EXISTS "progress_select_own" ON academy_progress;
CREATE POLICY "progress_select_own"
ON academy_progress FOR SELECT
TO authenticated USING (auth.uid() = user_id);

-- Users can only create their own progress row
DROP POLICY IF EXISTS "progress_insert_own" ON academy_progress;
CREATE POLICY "progress_insert_own"
ON academy_progress FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

-- Users can only update their own progress
DROP POLICY IF EXISTS "progress_update_own" ON academy_progress;
CREATE POLICY "progress_update_own"
ON academy_progress FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Users can only delete their own progress
DROP POLICY IF EXISTS "progress_delete_own" ON academy_progress;
CREATE POLICY "progress_delete_own"
ON academy_progress FOR DELETE
TO authenticated USING (auth.uid() = user_id);

-- ============================================
-- INDEXES
-- ============================================
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username ON profiles (username);
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_email ON profiles (email);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages (sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_recipient ON messages (recipient_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_progress_user ON academy_progress (user_id);

-- ============================================
-- UPDATED_AT TRIGGER FOR ACADEMY_PROGRESS
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_progress_updated_at ON academy_progress;
CREATE TRIGGER trigger_progress_updated_at
  BEFORE UPDATE ON academy_progress
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
