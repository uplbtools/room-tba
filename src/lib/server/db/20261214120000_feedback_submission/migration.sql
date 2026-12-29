ALTER TABLE "feedback"
	ADD COLUMN IF NOT EXISTS "category" text,
	ADD COLUMN IF NOT EXISTS "viewport" text,
	ADD COLUMN IF NOT EXISTS "submission_id" uuid;

CREATE UNIQUE INDEX IF NOT EXISTS "feedback_submission_id_unique" ON "feedback" ("submission_id");
