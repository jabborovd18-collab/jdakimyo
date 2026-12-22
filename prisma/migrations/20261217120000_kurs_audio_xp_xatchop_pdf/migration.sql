-- AlterTable: KursAudio (chapter PDF support)
ALTER TABLE "KursAudio"
  ADD COLUMN IF NOT EXISTS "pdfKalit" TEXT,
  ADD COLUMN IF NOT EXISTS "pdfBetlar" INTEGER NOT NULL DEFAULT 0;

-- AlterTable: KursAudioTinglash (anti-cheat actual listening seconds & XP award)
ALTER TABLE "KursAudioTinglash"
  ADD COLUMN IF NOT EXISTS "haqiqiySoniya" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "xpBerildi" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "olinganXp" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "xpBerilganAt" TIMESTAMP(3);

-- CreateTable: KursAudioXatchop (timestamp bookmarks with proportional ratio)
CREATE TABLE IF NOT EXISTS "KursAudioXatchop" (
    "id" TEXT NOT NULL,
    "audioId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "soniya" INTEGER NOT NULL,
    "ulush" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "diktorSlug" TEXT,
    "eslatma" VARCHAR(180),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KursAudioXatchop_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "KursAudioTinglash_userId_olinganXp_idx" ON "KursAudioTinglash"("userId", "olinganXp");
CREATE INDEX IF NOT EXISTS "KursAudioTinglash_xpBerildi_olinganXp_idx" ON "KursAudioTinglash"("xpBerildi", "olinganXp");
CREATE INDEX IF NOT EXISTS "KursAudioXatchop_userId_audioId_soniya_idx" ON "KursAudioXatchop"("userId", "audioId", "soniya");
CREATE INDEX IF NOT EXISTS "KursAudioXatchop_userId_createdAt_idx" ON "KursAudioXatchop"("userId", "createdAt");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'KursAudioXatchop_audioId_fkey'
  ) THEN
    ALTER TABLE "KursAudioXatchop"
      ADD CONSTRAINT "KursAudioXatchop_audioId_fkey"
      FOREIGN KEY ("audioId") REFERENCES "KursAudio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'KursAudioXatchop_userId_fkey'
  ) THEN
    ALTER TABLE "KursAudioXatchop"
      ADD CONSTRAINT "KursAudioXatchop_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
