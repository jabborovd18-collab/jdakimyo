-- AlterTable
ALTER TABLE "KursMavzuTest" ADD COLUMN "testTuri" TEXT NOT NULL DEFAULT 'kurs',
ADD COLUMN "sinf" INTEGER;

-- AlterTable
ALTER TABLE "KursAudio" ADD COLUMN "bepul" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "KursMavzuTest_testTuri_holat_tartib_idx" ON "KursMavzuTest"("testTuri", "holat", "tartib");

-- CreateIndex
CREATE INDEX "KursAudio_bepul_holat_darsRaqam_idx" ON "KursAudio"("bepul", "holat", "darsRaqam");
