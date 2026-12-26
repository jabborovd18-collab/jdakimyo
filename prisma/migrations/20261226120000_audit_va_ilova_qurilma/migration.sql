-- Audit 2026-12-26: IlovaQurilma jadvali, kompozit va partial unique indekslar (additiv va idempotent)

CREATE TABLE IF NOT EXISTS "IlovaQurilma" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "platforma" TEXT NOT NULL,
  "qurilmaNomi" TEXT,
  "userAgent" TEXT,
  "standalone" BOOLEAN NOT NULL DEFAULT false,
  "kirishSoni" INTEGER NOT NULL DEFAULT 1,
  "oxirgiKirishAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IlovaQurilma_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'IlovaQurilma_userId_fkey'
  ) THEN
    ALTER TABLE "IlovaQurilma"
      ADD CONSTRAINT "IlovaQurilma_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "IlovaQurilma_userId_platforma_key"
  ON "IlovaQurilma"("userId", "platforma");

CREATE INDEX IF NOT EXISTS "IlovaQurilma_platforma_oxirgiKirishAt_idx"
  ON "IlovaQurilma"("platforma", "oxirgiKirishAt" DESC);

CREATE INDEX IF NOT EXISTS "IlovaQurilma_oxirgiKirishAt_idx"
  ON "IlovaQurilma"("oxirgiKirishAt" DESC);

-- Audit kompozit indekslar
CREATE INDEX IF NOT EXISTS "KursMasalaTopshiriq_holat_updatedAt_idx"
  ON "KursMasalaTopshiriq"("holat", "updatedAt" DESC);

CREATE INDEX IF NOT EXISTS "KursMavzuUrinish_testId_holat_urinishRaqami_foiz_ball_sarfl_idx"
  ON "KursMavzuUrinish"("testId", "holat", "urinishRaqami", "foiz", "ball", "sarflanganSoniya");

CREATE INDEX IF NOT EXISTS "KursMavzuUrinish_holat_yakunlanganVaqt_idx"
  ON "KursMavzuUrinish"("holat", "yakunlanganVaqt" DESC);

CREATE INDEX IF NOT EXISTS "KursAzolik_holat_tugashAt_idx"
  ON "KursAzolik"("holat", "tugashAt");

CREATE INDEX IF NOT EXISTS "IlovaArenaProfil_jamiLp_updatedAt_userId_idx"
  ON "IlovaArenaProfil"("jamiLp" DESC, "updatedAt", "userId");

CREATE INDEX IF NOT EXISTS "IlovaKirishKod_holat_createdAt_idx"
  ON "IlovaKirishKod"("holat", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "IlovaPushObuna_faol_updatedAt_idx"
  ON "IlovaPushObuna"("faol", "updatedAt" DESC);

-- Tarixiy dublikatlarni xavfsiz tozalash (partial unique indekslar yiqilmasligi uchun)
WITH dup_urinish AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "testId", "userId"
    ORDER BY "urinishRaqami" DESC, "boshlanganVaqt" DESC, "id" DESC
  ) AS rn
  FROM "KursMavzuUrinish"
  WHERE "holat" = 'jarayonda'
)
UPDATE "KursMavzuUrinish"
SET "holat" = 'yakunlandi', "yakunlanganVaqt" = COALESCE("yakunlanganVaqt", NOW())
WHERE "id" IN (SELECT "id" FROM dup_urinish WHERE rn > 1);

WITH dup_tolov AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "chekHash"
    ORDER BY CASE WHEN "holat" = 'tasdiqlandi' THEN 0 ELSE 1 END, "createdAt" ASC, "id" ASC
  ) AS rn
  FROM "Tolov"
  WHERE "chekHash" IS NOT NULL AND "holat" IN ('kutilmoqda', 'tasdiqlandi')
)
UPDATE "Tolov"
SET "chekHash" = NULL
WHERE "id" IN (SELECT "id" FROM dup_tolov WHERE rn > 1);

-- Partial unique indekslar: parallel double-submit himoyasi
CREATE UNIQUE INDEX IF NOT EXISTS "KursMavzuUrinish_jarayonda_unique"
  ON "KursMavzuUrinish" ("testId", "userId")
  WHERE "holat" = 'jarayonda';

CREATE UNIQUE INDEX IF NOT EXISTS "Tolov_faol_chekHash_key"
  ON "Tolov" ("chekHash")
  WHERE "chekHash" IS NOT NULL AND "holat" IN ('kutilmoqda', 'tasdiqlandi');
