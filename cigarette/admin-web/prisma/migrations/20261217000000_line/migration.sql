-- LINE linking, reminder settings and the 4-digit PIN. Safe to run more than once.
CREATE TABLE IF NOT EXISTS "LineLink" (
    "userId" TEXT NOT NULL,
    "lineUserId" TEXT NOT NULL,
    "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "remindNoLog" BOOLEAN NOT NULL DEFAULT true,
    "noLogDays" INTEGER NOT NULL DEFAULT 2,
    "remindHour" INTEGER NOT NULL DEFAULT 20,
    "remindMinute" INTEGER NOT NULL DEFAULT 0,
    "remindCraving" BOOLEAN NOT NULL DEFAULT true,
    "cravingHour" INTEGER NOT NULL DEFAULT 15,
    "remindQuote" BOOLEAN NOT NULL DEFAULT true,
    "quoteHour" INTEGER NOT NULL DEFAULT 8,
    "remindMilestone" BOOLEAN NOT NULL DEFAULT true,
    "quietStartHour" INTEGER NOT NULL DEFAULT 22,
    "quietEndHour" INTEGER NOT NULL DEFAULT 7,
    "lastNoLogAt" TIMESTAMP(3),
    "lastCravingAt" TIMESTAMP(3),
    "lastQuoteAt" TIMESTAMP(3),
    "lastMilestoneDay" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "LineLink_pkey" PRIMARY KEY ("userId")
);
CREATE UNIQUE INDEX IF NOT EXISTS "LineLink_lineUserId_key" ON "LineLink"("lineUserId");

CREATE TABLE IF NOT EXISTS "LineLinkCode" (
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LineLinkCode_pkey" PRIMARY KEY ("userId")
);
CREATE INDEX IF NOT EXISTS "LineLinkCode_code_idx" ON "LineLinkCode"("code");

CREATE TABLE IF NOT EXISTS "LineAttempt" (
    "lineUserId" TEXT NOT NULL,
    "fails" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    CONSTRAINT "LineAttempt_pkey" PRIMARY KEY ("lineUserId")
);

ALTER TABLE "LineAttempt" ADD COLUMN IF NOT EXISTS "pendingUserId" TEXT;
ALTER TABLE "LineAttempt" ADD COLUMN IF NOT EXISTS "pendingUntil" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "UserPin" (
    "userId" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "fails" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "UserPin_pkey" PRIMARY KEY ("userId")
);

DO $$ BEGIN
  ALTER TABLE "LineLink" ADD CONSTRAINT "LineLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "LineLinkCode" ADD CONSTRAINT "LineLinkCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "UserPin" ADD CONSTRAINT "UserPin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- The API connects as the table owner; this keeps the public Supabase REST endpoint closed.
ALTER TABLE "LineLink" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LineLinkCode" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LineAttempt" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UserPin" ENABLE ROW LEVEL SECURITY;

-- Link approval in the app (accounts without a PIN) and the per-ID attempt cap. Safe to run more than once.
CREATE TABLE IF NOT EXISTS "LineLinkRequest" (
    "userId" TEXT NOT NULL,
    "lineUserId" TEXT NOT NULL,
    "lineName" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LineLinkRequest_pkey" PRIMARY KEY ("userId")
);
DO $$ BEGIN
  ALTER TABLE "LineLinkRequest" ADD CONSTRAINT "LineLinkRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "LineTargetAttempt" (
    "displayId" TEXT NOT NULL,
    "fails" INTEGER NOT NULL DEFAULT 0,
    "windowStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedUntil" TIMESTAMP(3),
    CONSTRAINT "LineTargetAttempt_pkey" PRIMARY KEY ("displayId")
);

ALTER TABLE "LineLinkRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LineTargetAttempt" ENABLE ROW LEVEL SECURITY;
