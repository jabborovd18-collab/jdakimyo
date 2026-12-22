-- Ko'p diktorli (multi-narrator) audio kitob qo'llab-quvvatlashi:
-- Har bir KursAudio bobi ostida bir nechta diktor ovozi (KursAudioOvoz) saqlanishi mumkin.

CREATE TABLE IF NOT EXISTS "KursAudioOvoz" (
    "id" TEXT NOT NULL,
    "audioId" TEXT NOT NULL,
    "diktorSlug" TEXT NOT NULL,
    "diktorNomi" TEXT NOT NULL,
    "diktorTavsif" TEXT,
    "manbaTuri" TEXT NOT NULL DEFAULT 'r2',
    "r2Kalit" TEXT,
    "audioUrl" TEXT,
    "davomiylikSoniya" INTEGER,
    "hajmBayt" BIGINT,
    "standart" BOOLEAN NOT NULL DEFAULT false,
    "tartib" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KursAudioOvoz_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "KursAudioOvoz_audioId_diktorSlug_key" ON "KursAudioOvoz"("audioId", "diktorSlug");
CREATE INDEX IF NOT EXISTS "KursAudioOvoz_audioId_tartib_idx" ON "KursAudioOvoz"("audioId", "tartib");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'KursAudioOvoz_audioId_fkey'
    ) THEN
        ALTER TABLE "KursAudioOvoz"
            ADD CONSTRAINT "KursAudioOvoz_audioId_fkey"
            FOREIGN KEY ("audioId") REFERENCES "KursAudio"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

ALTER TABLE "KursAudioTinglash"
    ADD COLUMN IF NOT EXISTS "oxirgiDiktorSlug" TEXT;
