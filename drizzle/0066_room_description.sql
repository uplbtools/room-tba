-- Optional longer text for a room, shown under its facts in the room panel.
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "description" text;
