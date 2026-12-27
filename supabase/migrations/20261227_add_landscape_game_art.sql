-- Adds a separate wide-art field so portrait Game List covers remain unchanged.
ALTER TABLE public.games
ADD COLUMN IF NOT EXISTS landscape_image_url text;
