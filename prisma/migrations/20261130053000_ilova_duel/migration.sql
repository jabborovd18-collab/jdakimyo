-- /ilova/kurs real vaqtdagi 1v1 Kurs Dueli jadvali
CREATE TABLE IF NOT EXISTS "KursDuel" (
  "id" TEXT NOT NULL,
  "kod" TEXT NOT NULL,
  "kursId" TEXT NOT NULL,
  "turi" TEXT NOT NULL DEFAULT 'kod',
  "holat" TEXT NOT NULL DEFAULT 'kutmoqda',
  "birinchiUserId" TEXT NOT NULL,
  "ikkinchiUserId" TEXT,
  "savollar" JSONB NOT NULL,
  "savolSoni" INTEGER NOT NULL DEFAULT 5,
  "harSavolSoniya" INTEGER NOT NULL DEFAULT 45,
  "birinchiJavoblar" JSONB NOT NULL DEFAULT '{}',
  "ikkinchiJavoblar" JSONB NOT NULL DEFAULT '{}',
  "birinchiBall" INTEGER NOT NULL DEFAULT 0,
  "ikkinchiBall" INTEGER NOT NULL DEFAULT 0,
  "birinchiSoniya" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "ikkinchiSoniya" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "joriyIndeks" INTEGER NOT NULL DEFAULT 0,
  "savolBoshlandiAt" TIMESTAMP(3),
  "golibUserId" TEXT,
  "berilganXp" INTEGER NOT NULL DEFAULT 0,
  "boshlanganAt" TIMESTAMP(3),
  "yakunlanganAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursDuel_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursDuel_kursId_fkey" FOREIGN KEY ("kursId") REFERENCES "Kurs"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "KursDuel_birinchiUserId_fkey" FOREIGN KEY ("birinchiUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "KursDuel_ikkinchiUserId_fkey" FOREIGN KEY ("ikkinchiUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "KursDuel_kod_key" ON "KursDuel"("kod");
CREATE INDEX IF NOT EXISTS "KursDuel_kursId_holat_turi_createdAt_idx" ON "KursDuel"("kursId", "holat", "turi", "createdAt");
CREATE INDEX IF NOT EXISTS "KursDuel_birinchiUserId_yakunlanganAt_idx" ON "KursDuel"("birinchiUserId", "yakunlanganAt");
CREATE INDEX IF NOT EXISTS "KursDuel_ikkinchiUserId_yakunlanganAt_idx" ON "KursDuel"("ikkinchiUserId", "yakunlanganAt");
CREATE INDEX IF NOT EXISTS "KursDuel_golibUserId_yakunlanganAt_idx" ON "KursDuel"("golibUserId", "yakunlanganAt");
