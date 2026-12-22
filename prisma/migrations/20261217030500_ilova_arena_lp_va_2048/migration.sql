-- CreateTable
CREATE TABLE "IlovaArenaProfil" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jamiLp" INTEGER NOT NULL DEFAULT 0,
    "mavsumLp" INTEGER NOT NULL DEFAULT 0,
    "mavsumKod" TEXT NOT NULL DEFAULT '2026-12',
    "ligaKod" TEXT NOT NULL DEFAULT 'bronza',
    "kunlikLp" INTEGER NOT NULL DEFAULT 0,
    "kunlikSana" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IlovaArenaProfil_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IlovaArena2048" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sessiyaId" TEXT,
    "seed" INTEGER NOT NULL DEFAULT 1,
    "engYuqoriBall" INTEGER NOT NULL DEFAULT 0,
    "engYuqoriElement" INTEGER NOT NULL DEFAULT 1,
    "engYuqoriBosqich" INTEGER NOT NULL DEFAULT 0,
    "engKamYurishOg" INTEGER,
    "joriyHolat" JSONB,
    "oxirgiYurishAt" TIMESTAMP(3),
    "jamiTasdiqlanganYurish" INTEGER NOT NULL DEFAULT 0,
    "shubahliUrinish" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IlovaArena2048_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IlovaArenaLpJurnal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "oyin" TEXT NOT NULL,
    "sabab" TEXT NOT NULL,
    "miqdor" INTEGER NOT NULL,
    "mavsumKod" TEXT NOT NULL,
    "noyobKalit" TEXT,
    "meta" JSONB,
    "yaratilganAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IlovaArenaLpJurnal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IlovaArenaProfil_userId_key" ON "IlovaArenaProfil"("userId");

-- CreateIndex
CREATE INDEX "IlovaArenaProfil_jamiLp_idx" ON "IlovaArenaProfil"("jamiLp" DESC);

-- CreateIndex
CREATE INDEX "IlovaArenaProfil_mavsumKod_mavsumLp_idx" ON "IlovaArenaProfil"("mavsumKod", "mavsumLp" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "IlovaArena2048_userId_key" ON "IlovaArena2048"("userId");

-- CreateIndex
CREATE INDEX "IlovaArena2048_engYuqoriElement_engYuqoriBall_idx" ON "IlovaArena2048"("engYuqoriElement" DESC, "engYuqoriBall" DESC);

-- CreateIndex
CREATE INDEX "IlovaArena2048_engYuqoriBall_idx" ON "IlovaArena2048"("engYuqoriBall" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "IlovaArenaLpJurnal_noyobKalit_key" ON "IlovaArenaLpJurnal"("noyobKalit");

-- CreateIndex
CREATE INDEX "IlovaArenaLpJurnal_userId_yaratilganAt_idx" ON "IlovaArenaLpJurnal"("userId", "yaratilganAt" DESC);

-- CreateIndex
CREATE INDEX "IlovaArenaLpJurnal_oyin_mavsumKod_idx" ON "IlovaArenaLpJurnal"("oyin", "mavsumKod");

-- AddForeignKey
ALTER TABLE "IlovaArenaProfil" ADD CONSTRAINT "IlovaArenaProfil_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IlovaArena2048" ADD CONSTRAINT "IlovaArena2048_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IlovaArenaLpJurnal" ADD CONSTRAINT "IlovaArenaLpJurnal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
