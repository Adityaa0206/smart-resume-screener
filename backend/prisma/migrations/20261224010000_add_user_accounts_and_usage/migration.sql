CREATE TABLE "User" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE TABLE "ScreeningUsage" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "dateKey" TEXT NOT NULL,
  "screeningCount" INTEGER NOT NULL DEFAULT 0,
  "resumeCount" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ScreeningUsage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ScreeningUsage_userId_dateKey_key" ON "ScreeningUsage"("userId", "dateKey");
CREATE INDEX "ScreeningUsage_dateKey_idx" ON "ScreeningUsage"("dateKey");
ALTER TABLE "ScreeningRun" ADD COLUMN "userId" TEXT;
CREATE INDEX "ScreeningRun_userId_createdAt_idx" ON "ScreeningRun"("userId", "createdAt");
ALTER TABLE "ScreeningUsage" ADD CONSTRAINT "ScreeningUsage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ScreeningRun" ADD CONSTRAINT "ScreeningRun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AppUsage" (
  "id" TEXT NOT NULL,
  "dateKey" TEXT NOT NULL,
  "screeningCount" INTEGER NOT NULL DEFAULT 0,
  "resumeCount" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AppUsage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AppUsage_dateKey_key" ON "AppUsage"("dateKey");
