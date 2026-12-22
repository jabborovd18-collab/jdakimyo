-- Bosqich 2.15: Registratsiya va autentifikatsiya xavfsizligi (100% additiv va idempotent)

-- 1. User: Bearer/sessiya bekor qilish versiyasi va parol o'rnatilganligi bayrog'i
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "sessiyaVersiya" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "parolOrnatilgan" BOOLEAN NOT NULL DEFAULT true;

-- 2. DoskaSessiya va IlovaKirishKod: channel-binding cookie xeshi va so'rovchi qurilma ma'lumoti
ALTER TABLE "DoskaSessiya"
  ADD COLUMN IF NOT EXISTS "mijozXesh" TEXT;

ALTER TABLE "IlovaKirishKod"
  ADD COLUMN IF NOT EXISTS "mijozXesh" TEXT;

ALTER TABLE "IlovaKirishKod"
  ADD COLUMN IF NOT EXISTS "qurilma" TEXT;

-- 3. ParolTiklashKod: Email OTP orqali o'z-o'ziga xizmat parol tiklash / birinchi parol o'rnatish
CREATE TABLE IF NOT EXISTS "ParolTiklashKod" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "kodXesh" TEXT NOT NULL,
  "urinish" INTEGER NOT NULL DEFAULT 0,
  "amalQiladi" TIMESTAMP(3) NOT NULL,
  "yuborilgan" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ParolTiklashKod_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ParolTiklashKod_userId_key" ON "ParolTiklashKod"("userId");
CREATE INDEX IF NOT EXISTS "ParolTiklashKod_amalQiladi_idx" ON "ParolTiklashKod"("amalQiladi");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ParolTiklashKod_userId_fkey'
  ) THEN
    ALTER TABLE "ParolTiklashKod"
      ADD CONSTRAINT "ParolTiklashKod_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- 4. Yetishmayotgan auth va tozalash indekslari
CREATE INDEX IF NOT EXISTS "Session_userId_idx" ON "Session"("userId");
CREATE INDEX IF NOT EXISTS "DoskaSessiya_tugaydi_idx" ON "DoskaSessiya"("tugaydi");
CREATE INDEX IF NOT EXISTS "DoskaSessiya_amalQiladi_idx" ON "DoskaSessiya"("amalQiladi");

-- 5. PostgreSQL katta-kichik harfga sezgir bo'lmagan noyob email va username indekslari
CREATE UNIQUE INDEX IF NOT EXISTS "User_email_lower_uq" ON "User" (LOWER("email"));
CREATE UNIQUE INDEX IF NOT EXISTS "User_username_lower_uq" ON "User" (LOWER("username"));
