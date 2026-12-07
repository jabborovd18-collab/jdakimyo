-- V3 Audit Tuzatishlari (K-02, K-03, K-05, K-19, J-05, J-09)
-- Eslatma: ushbu migratsiya V1 va V2 da qo'shilgan jadvallar, ustunlar,
-- cheklovlar (RESTRICT/UNIQUE) hamda qisman indekslarni idempotent tarzda qo'llaydi.

-- 1. User: ilova sinov Telegram chat ID uchun unikal cheklov (K-05)
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "ilovaSinovBoshlandiAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "ilovaSinovTgChatId" TEXT;
CREATE INDEX IF NOT EXISTS "User_role_idx" ON "User"("role");
CREATE INDEX IF NOT EXISTS "User_isBanned_idx" ON "User"("isBanned");
CREATE UNIQUE INDEX IF NOT EXISTS "User_ilovaSinovTgChatId_key" ON "User"("ilovaSinovTgChatId");

-- 2. IlovaSozlama, Kurs, KursAzolik va test daraxti qo'shimcha ustunlari, FK va indekslari
ALTER TABLE "IlovaSozlama" ADD COLUMN IF NOT EXISTS "tolovKartaRaqam" TEXT;
ALTER TABLE "IlovaSozlama" ADD COLUMN IF NOT EXISTS "tolovKartaEgasi" TEXT;
ALTER TABLE "IlovaSozlama" ADD COLUMN IF NOT EXISTS "tolovIzoh" TEXT;
ALTER TABLE "IlovaSozlama" ADD COLUMN IF NOT EXISTS "sinovKun" INTEGER NOT NULL DEFAULT 3;
ALTER TABLE "IlovaSozlama" ADD COLUMN IF NOT EXISTS "sinovDarsSoni" INTEGER NOT NULL DEFAULT 3;

ALTER TABLE "Kurs" ADD COLUMN IF NOT EXISTS "otaId" TEXT;
ALTER TABLE "Kurs" ADD COLUMN IF NOT EXISTS "turkumTuri" TEXT NOT NULL DEFAULT 'nazariy';
ALTER TABLE "Kurs" ADD COLUMN IF NOT EXISTS "ikon" TEXT;
ALTER TABLE "Kurs" ADD COLUMN IF NOT EXISTS "ketmaKet" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Kurs" ADD COLUMN IF NOT EXISTS "otishFoiz" INTEGER NOT NULL DEFAULT 80;
ALTER TABLE "Kurs" ADD COLUMN IF NOT EXISTS "quizKetmaKetSoni" INTEGER NOT NULL DEFAULT 3;
ALTER TABLE "Kurs" ADD COLUMN IF NOT EXISTS "narxSom" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Kurs" ADD COLUMN IF NOT EXISTS "obunaKun" INTEGER NOT NULL DEFAULT 30;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Kurs_otaId_fkey') THEN
    ALTER TABLE "Kurs"
      ADD CONSTRAINT "Kurs_otaId_fkey"
      FOREIGN KEY ("otaId") REFERENCES "Kurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS "Kurs_otaId_faol_tartib_idx" ON "Kurs"("otaId", "faol", "tartib");
CREATE INDEX IF NOT EXISTS "Kurs_turkumTuri_faol_tartib_idx" ON "Kurs"("turkumTuri", "faol", "tartib");

ALTER TABLE "KursAzolik" ADD COLUMN IF NOT EXISTS "manba" TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE "KursAzolik" ADD COLUMN IF NOT EXISTS "tugashAt" TIMESTAMP(3);
ALTER TABLE "KursAzolik" ADD COLUMN IF NOT EXISTS "sinovDarsChegarasi" INTEGER;
CREATE INDEX IF NOT EXISTS "KursAzolik_userId_holat_tugashAt_idx" ON "KursAzolik"("userId", "holat", "tugashAt");

ALTER TABLE "KursMavzuTest" ADD COLUMN IF NOT EXISTS "savolBankDanSoni" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "KursMavzuTest" ADD COLUMN IF NOT EXISTS "majburiyVideoId" TEXT;
ALTER TABLE "KursMavzuTest" ADD COLUMN IF NOT EXISTS "darsRaqam" INTEGER;

-- 3. KursTopMukofot: dublikat (testId, orin) yozuvlarni tozalab, unikal indeks qo'shamiz (K-19)
DELETE FROM "KursTopMukofot" a
USING "KursTopMukofot" b
WHERE a."testId" = b."testId" AND a."orin" = b."orin" AND a."id" < b."id";
DROP INDEX IF EXISTS "KursTopMukofot_testId_orin_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "KursTopMukofot_testId_orin_key" ON "KursTopMukofot"("testId", "orin");
CREATE INDEX IF NOT EXISTS "KursMavzuUrinish_userId_boshlanganVaqt_idx" ON "KursMavzuUrinish"("userId", "boshlanganVaqt");

-- 4. IlovaKirishKod qo'shimcha indeks
CREATE INDEX IF NOT EXISTS "IlovaKirishKod_userId_holat_idx" ON "IlovaKirishKod"("userId", "holat");

-- 5. KursDuel: birinchiUserId ON DELETE RESTRICT + jonli oyna indeksi (J-03, J-09)
ALTER TABLE "KursDuel" DROP CONSTRAINT IF EXISTS "KursDuel_birinchiUserId_fkey";
ALTER TABLE "KursDuel"
  ADD CONSTRAINT "KursDuel_birinchiUserId_fkey"
  FOREIGN KEY ("birinchiUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "KursDuel_holat_boshlanganAt_idx" ON "KursDuel"("holat", "boshlanganAt");

-- 6. KursVideo va KursVideoKorish
CREATE TABLE IF NOT EXISTS "KursVideo" (
  "id" TEXT NOT NULL,
  "kursId" TEXT NOT NULL,
  "darsRaqam" INTEGER NOT NULL DEFAULT 0,
  "turRaqami" INTEGER NOT NULL DEFAULT 0,
  "bolim" TEXT NOT NULL DEFAULT 'usul',
  "nomi" TEXT NOT NULL,
  "tavsif" TEXT,
  "manbaTuri" TEXT NOT NULL DEFAULT 'r2',
  "r2Kalit" TEXT,
  "driveFileId" TEXT,
  "posterUrl" TEXT,
  "davomiylikSoniya" INTEGER,
  "hajmBayt" BIGINT,
  "holat" TEXT NOT NULL DEFAULT 'qoralama',
  "majburiyKorish" BOOLEAN NOT NULL DEFAULT false,
  "tartib" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursVideo_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursVideo_kursId_fkey" FOREIGN KEY ("kursId") REFERENCES "Kurs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "KursVideo" ADD COLUMN IF NOT EXISTS "darsRaqam" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "KursVideo" ADD COLUMN IF NOT EXISTS "hajmBayt" BIGINT;
ALTER TABLE "KursVideo" ALTER COLUMN "hajmBayt" TYPE BIGINT;
ALTER TABLE "KursVideo" ADD COLUMN IF NOT EXISTS "majburiyKorish" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS "KursVideo_kursId_holat_darsRaqam_turRaqami_tartib_idx"
  ON "KursVideo"("kursId", "holat", "darsRaqam", "turRaqami", "tartib");
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'KursMavzuTest_majburiyVideoId_fkey') THEN
    ALTER TABLE "KursMavzuTest"
      ADD CONSTRAINT "KursMavzuTest_majburiyVideoId_fkey"
      FOREIGN KEY ("majburiyVideoId") REFERENCES "KursVideo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS "KursMavzuTest_majburiyVideoId_idx" ON "KursMavzuTest"("majburiyVideoId");

CREATE TABLE IF NOT EXISTS "KursVideoKorish" (
  "id" TEXT NOT NULL,
  "videoId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "maxSoniya" INTEGER NOT NULL DEFAULT 0,
  "yigilganSoniya" INTEGER NOT NULL DEFAULT 0,
  "jamiSoniya" INTEGER NOT NULL DEFAULT 0,
  "tugallandi" BOOLEAN NOT NULL DEFAULT false,
  "boshlanganAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "oxirgiHeartbeatAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "tugallanganAt" TIMESTAMP(3),
  CONSTRAINT "KursVideoKorish_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursVideoKorish_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "KursVideo"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "KursVideoKorish_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "KursVideoKorish_videoId_userId_key" ON "KursVideoKorish"("videoId", "userId");
CREATE INDEX IF NOT EXISTS "KursVideoKorish_userId_tugallandi_idx" ON "KursVideoKorish"("userId", "tugallandi");
CREATE INDEX IF NOT EXISTS "KursVideoKorish_videoId_tugallandi_idx" ON "KursVideoKorish"("videoId", "tugallandi");
CREATE INDEX IF NOT EXISTS "KursVideoKorish_userId_oxirgiHeartbeatAt_idx" ON "KursVideoKorish"("userId", "oxirgiHeartbeatAt");

-- 7. Tolov: clickPrepareId, chekHash, kursId ON DELETE RESTRICT, qisman noyobSumma unikal indeks (K-03, J-05, J-09)
CREATE TABLE IF NOT EXISTS "Tolov" (
  "id" TEXT NOT NULL,
  "clickPrepareId" SERIAL NOT NULL,
  "userId" TEXT NOT NULL,
  "kursId" TEXT NOT NULL,
  "summa" INTEGER NOT NULL,
  "noyobSumma" INTEGER NOT NULL,
  "tranzaksiyaId" TEXT NOT NULL,
  "tashqiTranzaksiyaId" TEXT,
  "tashqiHolat" INTEGER,
  "yaratilganMs" BIGINT,
  "bajarilganMs" BIGINT,
  "bekorMs" BIGINT,
  "bekorSabab" INTEGER,
  "chekRasmUrl" TEXT,
  "chekHash" TEXT,
  "holat" TEXT NOT NULL DEFAULT 'kutilmoqda',
  "manba" TEXT NOT NULL DEFAULT 'karta_chek',
  "aiTahlil" JSONB,
  "tasdiqlaganAdminId" TEXT,
  "adminIzoh" TEXT,
  "tasdiqlanganAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Tolov_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Tolov_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Tolov_kursId_fkey" FOREIGN KEY ("kursId") REFERENCES "Kurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
ALTER TABLE "Tolov" ADD COLUMN IF NOT EXISTS "clickPrepareId" SERIAL;
ALTER TABLE "Tolov" ADD COLUMN IF NOT EXISTS "tashqiTranzaksiyaId" TEXT;
ALTER TABLE "Tolov" ADD COLUMN IF NOT EXISTS "tashqiHolat" INTEGER;
ALTER TABLE "Tolov" ADD COLUMN IF NOT EXISTS "yaratilganMs" BIGINT;
ALTER TABLE "Tolov" ADD COLUMN IF NOT EXISTS "bajarilganMs" BIGINT;
ALTER TABLE "Tolov" ADD COLUMN IF NOT EXISTS "bekorMs" BIGINT;
ALTER TABLE "Tolov" ADD COLUMN IF NOT EXISTS "bekorSabab" INTEGER;
ALTER TABLE "Tolov" ADD COLUMN IF NOT EXISTS "chekHash" TEXT;
ALTER TABLE "Tolov" DROP CONSTRAINT IF EXISTS "Tolov_userId_fkey";
ALTER TABLE "Tolov"
  ADD CONSTRAINT "Tolov_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Tolov" DROP CONSTRAINT IF EXISTS "Tolov_kursId_fkey";
ALTER TABLE "Tolov"
  ADD CONSTRAINT "Tolov_kursId_fkey"
  FOREIGN KEY ("kursId") REFERENCES "Kurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS "Tolov_clickPrepareId_key" ON "Tolov"("clickPrepareId");
CREATE UNIQUE INDEX IF NOT EXISTS "Tolov_tranzaksiyaId_key" ON "Tolov"("tranzaksiyaId");
CREATE UNIQUE INDEX IF NOT EXISTS "Tolov_tashqiTranzaksiyaId_key" ON "Tolov"("tashqiTranzaksiyaId");
CREATE INDEX IF NOT EXISTS "Tolov_userId_createdAt_idx" ON "Tolov"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "Tolov_kursId_holat_idx" ON "Tolov"("kursId", "holat");
CREATE INDEX IF NOT EXISTS "Tolov_holat_noyobSumma_createdAt_idx" ON "Tolov"("holat", "noyobSumma", "createdAt");
CREATE INDEX IF NOT EXISTS "Tolov_holat_summa_createdAt_idx" ON "Tolov"("holat", "summa", "createdAt");
CREATE INDEX IF NOT EXISTS "Tolov_chekHash_idx" ON "Tolov"("chekHash");
CREATE INDEX IF NOT EXISTS "Tolov_tashqiHolat_manba_idx" ON "Tolov"("tashqiHolat", "manba");
-- Aktiv karta chek to'lovlarida noyobSumma takrorlanmasligi uchun qisman unikal indeks (J-05)
CREATE UNIQUE INDEX IF NOT EXISTS "Tolov_kutilmoqda_karta_noyobSumma_key"
  ON "Tolov"("noyobSumma")
  WHERE "holat" = 'kutilmoqda' AND "manba" = 'karta_chek';

-- 8. KursQollanma, KursSavolBank, KursMasala*, KursAudio*, Push, Eslatma
CREATE TABLE IF NOT EXISTS "KursQollanma" (
  "id" TEXT NOT NULL,
  "kursId" TEXT NOT NULL,
  "darsRaqam" INTEGER NOT NULL DEFAULT 0,
  "nomi" TEXT NOT NULL,
  "tavsif" TEXT,
  "faylUrl" TEXT NOT NULL,
  "r2Kalit" TEXT,
  "betlarSoni" INTEGER NOT NULL DEFAULT 1,
  "minOqishSoniya" INTEGER NOT NULL DEFAULT 120,
  "majburiy" BOOLEAN NOT NULL DEFAULT true,
  "holat" TEXT NOT NULL DEFAULT 'faol',
  "tartib" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursQollanma_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursQollanma_kursId_fkey" FOREIGN KEY ("kursId") REFERENCES "Kurs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "KursQollanma_kursId_holat_darsRaqam_tartib_idx" ON "KursQollanma"("kursId", "holat", "darsRaqam", "tartib");

CREATE TABLE IF NOT EXISTS "KursQollanmaOqish" (
  "id" TEXT NOT NULL,
  "qollanmaId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "oxirgiBet" INTEGER NOT NULL DEFAULT 1,
  "korilganBetlar" JSONB NOT NULL DEFAULT '[]',
  "yigilganSoniya" INTEGER NOT NULL DEFAULT 0,
  "tugallandi" BOOLEAN NOT NULL DEFAULT false,
  "oxirgiHeartbeatAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "tugallanganAt" TIMESTAMP(3),
  CONSTRAINT "KursQollanmaOqish_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursQollanmaOqish_qollanmaId_fkey" FOREIGN KEY ("qollanmaId") REFERENCES "KursQollanma"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "KursQollanmaOqish_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "KursQollanmaOqish_qollanmaId_userId_key" ON "KursQollanmaOqish"("qollanmaId", "userId");
CREATE INDEX IF NOT EXISTS "KursQollanmaOqish_userId_tugallandi_idx" ON "KursQollanmaOqish"("userId", "tugallandi");

CREATE TABLE IF NOT EXISTS "KursSavolBank" (
  "id" TEXT NOT NULL,
  "kursId" TEXT NOT NULL,
  "darsRaqam" INTEGER NOT NULL DEFAULT 0,
  "matn" TEXT NOT NULL,
  "rasmUrl" TEXT,
  "variantlar" JSONB NOT NULL,
  "togriId" TEXT NOT NULL,
  "izoh" TEXT,
  "qiyinlik" TEXT NOT NULL DEFAULT 'orta',
  "faol" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursSavolBank_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursSavolBank_kursId_fkey" FOREIGN KEY ("kursId") REFERENCES "Kurs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "KursSavolBank_kursId_darsRaqam_faol_idx" ON "KursSavolBank"("kursId", "darsRaqam", "faol");

CREATE TABLE IF NOT EXISTS "KursMasalaToplam" (
  "id" TEXT NOT NULL,
  "kursId" TEXT NOT NULL,
  "darsRaqam" INTEGER NOT NULL DEFAULT 0,
  "alohidaDars" BOOLEAN NOT NULL DEFAULT false,
  "nomi" TEXT NOT NULL,
  "tavsif" TEXT,
  "pdfUrl" TEXT,
  "pdfBetlar" INTEGER NOT NULL DEFAULT 1,
  "masalaSoni" INTEGER NOT NULL DEFAULT 30,
  "yashilMin" INTEGER NOT NULL DEFAULT 26,
  "binafshaMax" INTEGER NOT NULL DEFAULT 4,
  "kulrangMax" INTEGER NOT NULL DEFAULT 0,
  "sariqMax" INTEGER NOT NULL DEFAULT 0,
  "qizilMax" INTEGER NOT NULL DEFAULT 0,
  "majburiy" BOOLEAN NOT NULL DEFAULT true,
  "holat" TEXT NOT NULL DEFAULT 'faol',
  "tartib" INTEGER NOT NULL DEFAULT 0,
  "usulVaqtKodlari" JSONB NOT NULL DEFAULT '[]',
  "uslubYoriqnomasi" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursMasalaToplam_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursMasalaToplam_kursId_fkey" FOREIGN KEY ("kursId") REFERENCES "Kurs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "KursMasalaToplam" ADD COLUMN IF NOT EXISTS "uslubYoriqnomasi" TEXT;
CREATE INDEX IF NOT EXISTS "KursMasalaToplam_kursId_holat_darsRaqam_tartib_idx" ON "KursMasalaToplam"("kursId", "holat", "darsRaqam", "tartib");

CREATE TABLE IF NOT EXISTS "KursMasalaSavol" (
  "id" TEXT NOT NULL,
  "toplamId" TEXT NOT NULL,
  "raqam" INTEGER NOT NULL,
  "shartMatn" TEXT,
  "togriKalit" TEXT NOT NULL,
  "muqobilKalitlar" JSONB NOT NULL DEFAULT '[]',
  "asosiySon" DOUBLE PRECISION,
  "birlik" TEXT,
  "ruxsatXatoFoiz" DOUBLE PRECISION NOT NULL DEFAULT 2,
  "usulRaqami" INTEGER NOT NULL DEFAULT 1,
  "namunaMasalasi" TEXT,
  "daftarYechimRasmUrl" TEXT,
  "daftarYechimMatn" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursMasalaSavol_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursMasalaSavol_toplamId_fkey" FOREIGN KEY ("toplamId") REFERENCES "KursMasalaToplam"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "KursMasalaSavol_toplamId_raqam_key" ON "KursMasalaSavol"("toplamId", "raqam");
CREATE INDEX IF NOT EXISTS "KursMasalaSavol_toplamId_usulRaqami_idx" ON "KursMasalaSavol"("toplamId", "usulRaqami");

CREATE TABLE IF NOT EXISTS "KursMasalaTopshiriq" (
  "id" TEXT NOT NULL,
  "toplamId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "rasmUrllar" JSONB NOT NULL DEFAULT '[]',
  "yashilSoni" INTEGER NOT NULL DEFAULT 0,
  "binafshaSoni" INTEGER NOT NULL DEFAULT 0,
  "kulrangSoni" INTEGER NOT NULL DEFAULT 0,
  "sariqSoni" INTEGER NOT NULL DEFAULT 0,
  "qizilSoni" INTEGER NOT NULL DEFAULT 0,
  "otdi" BOOLEAN NOT NULL DEFAULT false,
  "holat" TEXT NOT NULL DEFAULT 'kutilmoqda',
  "avvalOtdi" BOOLEAN NOT NULL DEFAULT false,
  "tekshiruvBoshlandiAt" TIMESTAMP(3),
  "providerMeta" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursMasalaTopshiriq_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursMasalaTopshiriq_toplamId_fkey" FOREIGN KEY ("toplamId") REFERENCES "KursMasalaToplam"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "KursMasalaTopshiriq_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "KursMasalaTopshiriq" ADD COLUMN IF NOT EXISTS "avvalOtdi" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "KursMasalaTopshiriq" ADD COLUMN IF NOT EXISTS "tekshiruvBoshlandiAt" TIMESTAMP(3);
CREATE UNIQUE INDEX IF NOT EXISTS "KursMasalaTopshiriq_toplamId_userId_key" ON "KursMasalaTopshiriq"("toplamId", "userId");
CREATE INDEX IF NOT EXISTS "KursMasalaTopshiriq_userId_otdi_idx" ON "KursMasalaTopshiriq"("userId", "otdi");
CREATE INDEX IF NOT EXISTS "KursMasalaTopshiriq_userId_updatedAt_idx" ON "KursMasalaTopshiriq"("userId", "updatedAt");

CREATE TABLE IF NOT EXISTS "KursMasalaNatija" (
  "id" TEXT NOT NULL,
  "topshiriqId" TEXT NOT NULL,
  "raqam" INTEGER NOT NULL,
  "haqiqiyRaqam" INTEGER,
  "rang" TEXT NOT NULL DEFAULT 'yechilmagan',
  "oqilganYechim" TEXT,
  "oqilganKalit" TEXT,
  "raqamAlmashgan" BOOLEAN NOT NULL DEFAULT false,
  "maydaXato" TEXT,
  "tavsif" TEXT,
  "yechimKorildi" BOOLEAN NOT NULL DEFAULT false,
  "yechimKorilganAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursMasalaNatija_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursMasalaNatija_topshiriqId_fkey" FOREIGN KEY ("topshiriqId") REFERENCES "KursMasalaTopshiriq"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "KursMasalaNatija_topshiriqId_raqam_key" ON "KursMasalaNatija"("topshiriqId", "raqam");
CREATE INDEX IF NOT EXISTS "KursMasalaNatija_topshiriqId_rang_idx" ON "KursMasalaNatija"("topshiriqId", "rang");

CREATE TABLE IF NOT EXISTS "KursAudio" (
  "id" TEXT NOT NULL,
  "kursId" TEXT NOT NULL,
  "darsRaqam" INTEGER NOT NULL DEFAULT 0,
  "nomi" TEXT NOT NULL,
  "tavsif" TEXT,
  "muqovaUrl" TEXT,
  "manbaTuri" TEXT NOT NULL DEFAULT 'blob',
  "r2Kalit" TEXT,
  "audioUrl" TEXT,
  "davomiylikSoniya" INTEGER,
  "hajmBayt" BIGINT,
  "holat" TEXT NOT NULL DEFAULT 'faol',
  "tartib" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursAudio_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursAudio_kursId_fkey" FOREIGN KEY ("kursId") REFERENCES "Kurs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "KursAudio" ALTER COLUMN "hajmBayt" TYPE BIGINT;
CREATE INDEX IF NOT EXISTS "KursAudio_kursId_holat_darsRaqam_tartib_idx" ON "KursAudio"("kursId", "holat", "darsRaqam", "tartib");

CREATE TABLE IF NOT EXISTS "KursAudioTinglash" (
  "id" TEXT NOT NULL,
  "audioId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "oxirgiSoniya" INTEGER NOT NULL DEFAULT 0,
  "jamiSoniya" INTEGER NOT NULL DEFAULT 0,
  "tinglandi" BOOLEAN NOT NULL DEFAULT false,
  "oxirgiTinglanganAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursAudioTinglash_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursAudioTinglash_audioId_fkey" FOREIGN KEY ("audioId") REFERENCES "KursAudio"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "KursAudioTinglash_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "KursAudioTinglash_audioId_userId_key" ON "KursAudioTinglash"("audioId", "userId");
CREATE INDEX IF NOT EXISTS "KursAudioTinglash_userId_tinglandi_idx" ON "KursAudioTinglash"("userId", "tinglandi");
CREATE INDEX IF NOT EXISTS "KursAudioTinglash_audioId_tinglandi_idx" ON "KursAudioTinglash"("audioId", "tinglandi");
CREATE INDEX IF NOT EXISTS "KursAudioTinglash_userId_oxirgiTinglanganAt_idx" ON "KursAudioTinglash"("userId", "oxirgiTinglanganAt");

CREATE TABLE IF NOT EXISTS "IlovaPushObuna" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "endpoint" TEXT NOT NULL,
  "p256dh" TEXT NOT NULL,
  "auth" TEXT NOT NULL,
  "userAgent" TEXT,
  "faol" BOOLEAN NOT NULL DEFAULT true,
  "xatoSoni" INTEGER NOT NULL DEFAULT 0,
  "oxirgiYuborilganAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IlovaPushObuna_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IlovaPushObuna_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "IlovaPushObuna" ADD COLUMN IF NOT EXISTS "xatoSoni" INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS "IlovaPushObuna_endpoint_key" ON "IlovaPushObuna"("endpoint");
CREATE INDEX IF NOT EXISTS "IlovaPushObuna_userId_faol_idx" ON "IlovaPushObuna"("userId", "faol");

CREATE TABLE IF NOT EXISTS "IlovaEslatmaLog" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "kunKaliti" TEXT NOT NULL,
  "sabab" TEXT NOT NULL,
  "unikalKalit" TEXT,
  "shablonKod" TEXT NOT NULL,
  "sarlavha" TEXT NOT NULL,
  "matn" TEXT NOT NULL,
  "kanallar" TEXT NOT NULL,
  "pushYuborildi" INTEGER NOT NULL DEFAULT 0,
  "tgYuborildi" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IlovaEslatmaLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IlovaEslatmaLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "IlovaEslatmaLog" ADD COLUMN IF NOT EXISTS "unikalKalit" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "IlovaEslatmaLog_unikalKalit_key" ON "IlovaEslatmaLog"("unikalKalit");
CREATE INDEX IF NOT EXISTS "IlovaEslatmaLog_userId_kunKaliti_idx" ON "IlovaEslatmaLog"("userId", "kunKaliti");
CREATE INDEX IF NOT EXISTS "IlovaEslatmaLog_kunKaliti_sabab_idx" ON "IlovaEslatmaLog"("kunKaliti", "sabab");
CREATE INDEX IF NOT EXISTS "IlovaEslatmaLog_userId_createdAt_idx" ON "IlovaEslatmaLog"("userId", "createdAt");
