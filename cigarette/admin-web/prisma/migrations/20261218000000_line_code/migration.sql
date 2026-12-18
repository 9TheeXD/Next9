-- Per-account LINE link code: 2 lowercase letters + 4 digits (e.g. ab1234), harder to guess than the
-- 4-digit display ID. Gives every existing account one. Safe to run more than once.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lineCode" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "User_lineCode_key" ON "User"("lineCode");
ALTER TABLE "User" ALTER COLUMN "lineCode" SET DEFAULT (chr(97 + floor(random() * 26)::int) || chr(97 + floor(random() * 26)::int) || lpad(floor(random() * 10000)::text, 4, '0'));
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT id FROM "User" WHERE "lineCode" IS NULL LOOP
    LOOP
      BEGIN
        UPDATE "User" SET "lineCode" = chr(97 + floor(random() * 26)::int) || chr(97 + floor(random() * 26)::int) || lpad(floor(random() * 10000)::text, 4, '0') WHERE id = r.id;
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        -- taken: draw again
      END;
    END LOOP;
  END LOOP;
END $$;
