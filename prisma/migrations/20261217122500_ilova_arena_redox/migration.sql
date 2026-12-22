-- CreateTable
CREATE TABLE "IlovaArenaRedox" (
    "id" TEXT NOT NULL,
    "tartib" INTEGER NOT NULL,
    "daraja" INTEGER NOT NULL,
    "tenglama" TEXT NOT NULL,
    "left" JSONB NOT NULL,
    "right" JSONB NOT NULL,
    "answer" JSONB NOT NULL,
    "oksidlovchi" TEXT NOT NULL,
    "qaytaruvchi" TEXT NOT NULL,
    "turi" TEXT NOT NULL,
    "faol" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IlovaArenaRedox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IlovaArenaRedox_tartib_key" ON "IlovaArenaRedox"("tartib");

-- CreateIndex
CREATE UNIQUE INDEX "IlovaArenaRedox_tenglama_key" ON "IlovaArenaRedox"("tenglama");

-- CreateIndex
CREATE INDEX "IlovaArenaRedox_faol_daraja_tartib_idx" ON "IlovaArenaRedox"("faol", "daraja", "tartib");
