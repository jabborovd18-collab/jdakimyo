-- /ilova/kurs test savollari xatoligi bo'yicha shikoyatlar
CREATE TABLE IF NOT EXISTS "IlovaSavolShikoyat" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "testId" TEXT NOT NULL,
  "urinishId" TEXT,
  "savolId" TEXT NOT NULL,
  "sabab" TEXT NOT NULL,
  "izoh" TEXT,
  "savolMatn" TEXT,
  "holat" TEXT NOT NULL DEFAULT 'yangi',
  "adminIzoh" TEXT,
  "korilganById" TEXT,
  "korilganAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IlovaSavolShikoyat_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IlovaSavolShikoyat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "IlovaSavolShikoyat_testId_fkey" FOREIGN KEY ("testId") REFERENCES "KursMavzuTest"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "IlovaSavolShikoyat_holat_createdAt_idx" ON "IlovaSavolShikoyat"("holat", "createdAt");
CREATE INDEX IF NOT EXISTS "IlovaSavolShikoyat_testId_savolId_idx" ON "IlovaSavolShikoyat"("testId", "savolId");
CREATE INDEX IF NOT EXISTS "IlovaSavolShikoyat_userId_testId_savolId_holat_idx" ON "IlovaSavolShikoyat"("userId", "testId", "savolId", "holat");
