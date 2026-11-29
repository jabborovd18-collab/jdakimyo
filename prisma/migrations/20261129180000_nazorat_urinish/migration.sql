CREATE TABLE IF NOT EXISTS "NazoratUrinish" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "nazoratSlug" TEXT NOT NULL DEFAULT 'kimyo0dan-1-chorak',
  "ism" TEXT NOT NULL,
  "familiya" TEXT NOT NULL,
  "ismKaliti" TEXT NOT NULL,
  "ipXeshi" TEXT,
  "savolTartibi" JSONB NOT NULL,
  "variantTartibi" JSONB NOT NULL,
  "javoblar" JSONB NOT NULL,
  "holat" TEXT NOT NULL DEFAULT 'jarayonda',
  "ball" INTEGER,
  "jamiSavollar" INTEGER NOT NULL DEFAULT 30,
  "foiz" DOUBLE PRECISION,
  "otdi" BOOLEAN,
  "sarflanganSoniya" INTEGER,
  "boshlanganVaqt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "yakunlanganVaqt" TIMESTAMP(3)
);

CREATE INDEX IF NOT EXISTS "NazoratUrinish_nazoratSlug_holat_yakunlanganVaqt_idx" ON "NazoratUrinish"("nazoratSlug", "holat", "yakunlanganVaqt");
CREATE INDEX IF NOT EXISTS "NazoratUrinish_nazoratSlug_ismKaliti_boshlanganVaqt_idx" ON "NazoratUrinish"("nazoratSlug", "ismKaliti", "boshlanganVaqt");
CREATE INDEX IF NOT EXISTS "NazoratUrinish_nazoratSlug_ipXeshi_boshlanganVaqt_idx" ON "NazoratUrinish"("nazoratSlug", "ipXeshi", "boshlanganVaqt");
