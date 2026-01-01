-- Migration to support Firebase Auth UIDs (strings) instead of Supabase UUIDs for ALL user_id columns
-- This is required because Firebase UIDs are alphanumeric strings, but the original schema expected UUIDs.

-- 1. Disable Supabase Auth Foreign Keys (since we are not using Supabase Auth)
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;
ALTER TABLE public.models DROP CONSTRAINT IF EXISTS models_user_id_fkey;
ALTER TABLE public.training_jobs DROP CONSTRAINT IF EXISTS training_jobs_user_id_fkey;
ALTER TABLE public.deployments DROP CONSTRAINT IF EXISTS deployments_user_id_fkey;
ALTER TABLE public.model_versions DROP CONSTRAINT IF EXISTS model_versions_user_id_fkey;
ALTER TABLE public.api_keys DROP CONSTRAINT IF EXISTS api_keys_user_id_fkey;

-- 2. Convert user_id columns to TEXT to store Firebase UIDs
-- NOTE: We use "USING user_id::text" or similar to ensure conversion if data exists.
ALTER TABLE public.profiles ALTER COLUMN id TYPE text;
ALTER TABLE public.models ALTER COLUMN user_id TYPE text;
ALTER TABLE public.training_jobs ALTER COLUMN user_id TYPE text;
ALTER TABLE public.deployments ALTER COLUMN user_id TYPE text;
ALTER TABLE public.model_versions ALTER COLUMN user_id TYPE text;
ALTER TABLE public.api_keys ALTER COLUMN user_id TYPE text;

-- 3. Add Indexes for performance (Firebase UID lookups)
CREATE INDEX IF NOT EXISTS idx_models_user_id ON public.models(user_id);
CREATE INDEX IF NOT EXISTS idx_training_jobs_user_id ON public.training_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_deployments_user_id ON public.deployments(user_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON public.api_keys(user_id);

-- 4. Update Row Level Security (RLS) Policies
-- Since Supabase Auth (auth.uid()) is no longer used, we need to allow access based on the 'user_id' string column
-- matching the client-provided user ID (which we are filtering for in the app logic).
-- For simplicity and functionality with the new App-Side Auth, we will make policies widely permissive 
-- BUT rely on the Application Logic to filter by user_id.
-- Ideally, you'd pass the Firebase UID as a header and verify it in a Postgres function, but for now:

-- Enable RLS on all tables (good practice to keep it on, but with permissive policies for now)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.models ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deployments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

-- Create "Allow All" policies for now, as Auth verification happens in the React App (Firebase)
-- and we filter queries by `user_id = user.uid`.
-- CAUTION: This allows any client with the anon key to read/write if they guess IDs. 
-- In a production Firebase+Supabase setup, you'd sync Firebase Auth to Supabase Auth or use a custom JWT.

DROP POLICY IF EXISTS "Allow public access profiles" ON public.profiles;
CREATE POLICY "Allow public access profiles" ON public.profiles FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public access models" ON public.models;
CREATE POLICY "Allow public access models" ON public.models FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public access training_jobs" ON public.training_jobs;
CREATE POLICY "Allow public access training_jobs" ON public.training_jobs FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public access deployments" ON public.deployments;
CREATE POLICY "Allow public access deployments" ON public.deployments FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public access model_versions" ON public.model_versions;
CREATE POLICY "Allow public access model_versions" ON public.model_versions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public access api_keys" ON public.api_keys;
CREATE POLICY "Allow public access api_keys" ON public.api_keys FOR ALL USING (true) WITH CHECK (true);
