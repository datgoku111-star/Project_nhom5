-- ============================================================
-- Migration: 012_wishlists
-- Creates the wishlists table for persistent user savelists
-- ============================================================

CREATE TABLE IF NOT EXISTS public.wishlists (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('stay', 'experience', 'car')),
  item_id TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT wishlists_user_item_unique UNIQUE (user_id, item_type, item_id)
);

-- Indexes for user wishlist filtering and newest-first listing (leftmost user_id queries are also covered)
CREATE INDEX IF NOT EXISTS idx_wishlists_user_item_type ON public.wishlists(user_id, item_type);
CREATE INDEX IF NOT EXISTS idx_wishlists_user_created_at ON public.wishlists(user_id, created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;

-- Policy: Authenticated users can only view their own wishlists
DROP POLICY IF EXISTS "Users can view their own wishlists" ON public.wishlists;
CREATE POLICY "Users can view their own wishlists"
  ON public.wishlists FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Authenticated users can only insert into their own wishlists
DROP POLICY IF EXISTS "Users can insert their own wishlists" ON public.wishlists;
CREATE POLICY "Users can insert their own wishlists"
  ON public.wishlists FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Authenticated users can only delete their own wishlists
DROP POLICY IF EXISTS "Users can delete their own wishlists" ON public.wishlists;
CREATE POLICY "Users can delete their own wishlists"
  ON public.wishlists FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
