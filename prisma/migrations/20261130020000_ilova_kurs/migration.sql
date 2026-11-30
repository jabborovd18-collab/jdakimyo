-- JDA Kimyo Ilova (/ilova/kurs) modellari

CREATE TABLE IF NOT EXISTS "IlovaSozlama" (
  "id" TEXT NOT NULL DEFAULT 'asosiy',
  "reklamaSarlavha" TEXT NOT NULL DEFAULT 'JDA Kimyo — Yopiq Kurs Ilovasi',
  "reklamaMatn" TEXT,
  "afzalliklar" JSONB,
  "tgAloqaUrl" TEXT,
  "tgAloqaMatn" TEXT NOT NULL DEFAULT 'Kursga qo''shilish (Admin)',
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IlovaSozlama_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Kurs" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "nomi" TEXT NOT NULL,
  "qisqaNomi" TEXT,
  "tavsif" TEXT,
  "reklamaMatn" TEXT,
  "tgAloqa" TEXT,
  "rang" TEXT NOT NULL DEFAULT 'blue',
  "faol" BOOLEAN NOT NULL DEFAULT true,
  "tartib" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Kurs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Kurs_slug_key" ON "Kurs"("slug");
CREATE INDEX IF NOT EXISTS "Kurs_faol_tartib_idx" ON "Kurs"("faol", "tartib");

CREATE TABLE IF NOT EXISTS "KursAzolik" (
  "id" TEXT NOT NULL,
  "kursId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "holat" TEXT NOT NULL DEFAULT 'faol',
  "qoshganAdminId" TEXT,
  "izoh" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursAzolik_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursAzolik_kursId_fkey" FOREIGN KEY ("kursId") REFERENCES "Kurs"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "KursAzolik_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "KursAzolik_kursId_userId_key" ON "KursAzolik"("kursId", "userId");
CREATE INDEX IF NOT EXISTS "KursAzolik_userId_holat_idx" ON "KursAzolik"("userId", "holat");
CREATE INDEX IF NOT EXISTS "KursAzolik_kursId_holat_idx" ON "KursAzolik"("kursId", "holat");

CREATE TABLE IF NOT EXISTS "KursMavzuTest" (
  "id" TEXT NOT NULL,
  "kursId" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "nomi" TEXT NOT NULL,
  "mavzuNomi" TEXT NOT NULL,
  "tavsif" TEXT,
  "savollar" JSONB NOT NULL,
  "savollarSoni" INTEGER NOT NULL DEFAULT 0,
  "vaqtDaqiqa" INTEGER NOT NULL DEFAULT 20,
  "holat" TEXT NOT NULL DEFAULT 'qoralama',
  "boshlanishVaqti" TIMESTAMP(3),
  "tugashVaqti" TIMESTAMP(3),
  "aralashtir" BOOLEAN NOT NULL DEFAULT true,
  "izohKorsat" BOOLEAN NOT NULL DEFAULT true,
  "urinishXp" INTEGER NOT NULL DEFAULT 20,
  "qulfSavollar" BOOLEAN NOT NULL DEFAULT false,
  "tartib" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursMavzuTest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursMavzuTest_kursId_fkey" FOREIGN KEY ("kursId") REFERENCES "Kurs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "KursMavzuTest_slug_key" ON "KursMavzuTest"("slug");
CREATE INDEX IF NOT EXISTS "KursMavzuTest_kursId_holat_tartib_idx" ON "KursMavzuTest"("kursId", "holat", "tartib");
CREATE INDEX IF NOT EXISTS "KursMavzuTest_boshlanishVaqti_tugashVaqti_idx" ON "KursMavzuTest"("boshlanishVaqti", "tugashVaqti");

CREATE TABLE IF NOT EXISTS "KursMavzuUrinish" (
  "id" TEXT NOT NULL,
  "testId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "urinishRaqami" INTEGER NOT NULL DEFAULT 1,
  "savolTartibi" JSONB NOT NULL,
  "variantTartibi" JSONB NOT NULL,
  "javoblar" JSONB NOT NULL,
  "holat" TEXT NOT NULL DEFAULT 'jarayonda',
  "ball" INTEGER NOT NULL DEFAULT 0,
  "jamiSavollar" INTEGER NOT NULL DEFAULT 0,
  "foiz" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "sarflanganSoniya" INTEGER,
  "yakunlandiXP" INTEGER NOT NULL DEFAULT 0,
  "boshlanganVaqt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "yakunlanganVaqt" TIMESTAMP(3),
  "mukofotTekshirildi" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "KursMavzuUrinish_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursMavzuUrinish_testId_fkey" FOREIGN KEY ("testId") REFERENCES "KursMavzuTest"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "KursMavzuUrinish_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "KursMavzuUrinish_testId_userId_urinishRaqami_key" ON "KursMavzuUrinish"("testId", "userId", "urinishRaqami");
CREATE INDEX IF NOT EXISTS "KursMavzuUrinish_testId_holat_urinishRaqami_ball_sarflanganSo_idx" ON "KursMavzuUrinish"("testId", "holat", "urinishRaqami", "ball", "sarflanganSoniya");
CREATE INDEX IF NOT EXISTS "KursMavzuUrinish_userId_holat_yakunlanganVaqt_idx" ON "KursMavzuUrinish"("userId", "holat", "yakunlanganVaqt");
CREATE INDEX IF NOT EXISTS "KursMavzuUrinish_holat_urinishRaqami_mukofotTekshirildi_yak_idx" ON "KursMavzuUrinish"("holat", "urinishRaqami", "mukofotTekshirildi", "yakunlanganVaqt");

CREATE TABLE IF NOT EXISTS "KursTopMukofot" (
  "id" TEXT NOT NULL,
  "testId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "urinishId" TEXT NOT NULL,
  "orin" INTEGER NOT NULL,
  "xp" INTEGER NOT NULL,
  "kesimVaqti" TIMESTAMP(3) NOT NULL,
  "olinganVaqt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursTopMukofot_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursTopMukofot_testId_fkey" FOREIGN KEY ("testId") REFERENCES "KursMavzuTest"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "KursTopMukofot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "KursTopMukofot_testId_userId_key" ON "KursTopMukofot"("testId", "userId");
CREATE INDEX IF NOT EXISTS "KursTopMukofot_userId_olinganVaqt_idx" ON "KursTopMukofot"("userId", "olinganVaqt");
CREATE INDEX IF NOT EXISTS "KursTopMukofot_testId_orin_idx" ON "KursTopMukofot"("testId", "orin");

CREATE TABLE IF NOT EXISTS "KursElon" (
  "id" TEXT NOT NULL,
  "kursId" TEXT,
  "sarlavha" TEXT NOT NULL,
  "matn" TEXT NOT NULL,
  "turi" TEXT NOT NULL DEFAULT 'elon',
  "rasmUrl" TEXT,
  "faylUrl" TEXT,
  "faylNomi" TEXT,
  "havola" TEXT,
  "havolaMatn" TEXT,
  "pin" BOOLEAN NOT NULL DEFAULT false,
  "faol" BOOLEAN NOT NULL DEFAULT true,
  "muallifId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursElon_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursElon_kursId_fkey" FOREIGN KEY ("kursId") REFERENCES "Kurs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "KursElon_faol_pin_createdAt_idx" ON "KursElon"("faol", "pin", "createdAt");
CREATE INDEX IF NOT EXISTS "KursElon_kursId_faol_createdAt_idx" ON "KursElon"("kursId", "faol", "createdAt");

CREATE TABLE IF NOT EXISTS "KursElonTasdiq" (
  "id" TEXT NOT NULL,
  "elonId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tanishdiAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KursElonTasdiq_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KursElonTasdiq_elonId_fkey" FOREIGN KEY ("elonId") REFERENCES "KursElon"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "KursElonTasdiq_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "KursElonTasdiq_elonId_userId_key" ON "KursElonTasdiq"("elonId", "userId");
CREATE INDEX IF NOT EXISTS "KursElonTasdiq_userId_tanishdiAt_idx" ON "KursElonTasdiq"("userId", "tanishdiAt");

CREATE TABLE IF NOT EXISTS "IlovaKirishKod" (
  "id" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "kod" TEXT,
  "turi" TEXT NOT NULL,
  "holat" TEXT NOT NULL DEFAULT 'kutilmoqda',
  "email" TEXT,
  "chatId" TEXT,
  "tgUsername" TEXT,
  "tgIsm" TEXT,
  "userId" TEXT,
  "urinish" INTEGER NOT NULL DEFAULT 0,
  "tugashVaqti" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IlovaKirishKod_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IlovaKirishKod_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "IlovaKirishKod_token_key" ON "IlovaKirishKod"("token");
CREATE INDEX IF NOT EXISTS "IlovaKirishKod_turi_email_holat_idx" ON "IlovaKirishKod"("turi", "email", "holat");
CREATE INDEX IF NOT EXISTS "IlovaKirishKod_turi_holat_tugashVaqti_idx" ON "IlovaKirishKod"("turi", "holat", "tugashVaqti");
CREATE INDEX IF NOT EXISTS "IlovaKirishKod_chatId_holat_idx" ON "IlovaKirishKod"("chatId", "holat");
