-- Create model_versions table for tracking model states
CREATE TABLE public.model_versions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  model_id UUID NOT NULL REFERENCES public.models(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  version_number INTEGER NOT NULL DEFAULT 1,
  name TEXT,
  description TEXT,
  parameters JSONB DEFAULT '{}'::jsonb,
  accuracy NUMERIC,
  training_progress INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  snapshot_data JSONB DEFAULT '{}'::jsonb
);

-- Add unique constraint for version numbers per model
ALTER TABLE public.model_versions 
ADD CONSTRAINT unique_model_version UNIQUE (model_id, version_number);

-- Enable Row Level Security
ALTER TABLE public.model_versions ENABLE ROW LEVEL SECURITY;

-- Create policies for user access
CREATE POLICY "Users can view their own model versions" 
ON public.model_versions 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own model versions" 
ON public.model_versions 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own model versions" 
ON public.model_versions 
FOR DELETE 
USING (auth.uid() = user_id);

-- Enable realtime for model_versions
ALTER PUBLICATION supabase_realtime ADD TABLE public.model_versions;