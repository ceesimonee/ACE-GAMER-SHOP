-- Adds a separate wide artwork URL without changing portrait game covers.
alter table public.games add column if not exists landscape_image_url text;
