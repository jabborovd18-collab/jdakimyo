-- X2 (A variant): har o'quvchi o'z 24 soatlik kesimidagi TOP-5 o'rni mukofotini oladi;
-- bitta testda bitta o'quvchiga faqat bir marta mukofot (KursTopMukofot_testId_userId_key saqlanadi).
DROP INDEX IF EXISTS "KursTopMukofot_testId_orin_key";
CREATE INDEX IF NOT EXISTS "KursTopMukofot_testId_orin_idx" ON "KursTopMukofot"("testId", "orin");
