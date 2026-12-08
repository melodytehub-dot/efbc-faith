-- Photo captions and the year used by the gallery filters.
ALTER TABLE gallery_items ADD COLUMN description TEXT;
ALTER TABLE gallery_items ADD COLUMN year INTEGER;
UPDATE gallery_items SET year = CAST(strftime('%Y', created_at) AS INTEGER) WHERE year IS NULL;
