-- /ilova/kurs uchun saqlangan savollar va hal qilingan xatolar belgilari
CREATE TABLE IF NOT EXISTS "IlovaSavolBelgi" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "testId" TEXT NOT NULL,
  "savolId" TEXT NOT NULL,
  "turi" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IlovaSavolBelgi_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IlovaSavolBelgi_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "IlovaSavolBelgi_testId_fkey" FOREIGN KEY ("testId") REFERENCES "KursMavzuTest"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "IlovaSavolBelgi_userId_testId_savolId_turi_key" ON "IlovaSavolBelgi"("userId", "testId", "savolId", "turi");
CREATE INDEX IF NOT EXISTS "IlovaSavolBelgi_userId_turi_createdAt_idx" ON "IlovaSavolBelgi"("userId", "turi", "createdAt");
