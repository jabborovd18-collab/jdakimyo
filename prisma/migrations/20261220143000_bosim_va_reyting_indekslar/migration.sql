-- Additive performance indexes for high-load leaderboard, arena, duel, test, and payment queries.
-- Safe & idempotent (IF NOT EXISTS).

CREATE INDEX IF NOT EXISTS "User_isBanned_role_stars_totalPoints_id_idx"
  ON "User"("isBanned", "role", "stars" DESC, "totalPoints" DESC, "id");

CREATE INDEX IF NOT EXISTS "User_isBanned_role_weeklyStars_totalPoints_id_idx"
  ON "User"("isBanned", "role", "weeklyStars" DESC, "totalPoints" DESC, "id");

CREATE INDEX IF NOT EXISTS "User_isBanned_role_monthlyStars_totalPoints_id_idx"
  ON "User"("isBanned", "role", "monthlyStars" DESC, "totalPoints" DESC, "id");

CREATE INDEX IF NOT EXISTS "User_isBanned_role_totalPoints_id_idx"
  ON "User"("isBanned", "role", "totalPoints" DESC, "id");

CREATE INDEX IF NOT EXISTS "User_isBanned_role_currentStreak_id_idx"
  ON "User"("isBanned", "role", "currentStreak" DESC, "id");

CREATE INDEX IF NOT EXISTS "ProfilLog_toifa_createdAt_idx"
  ON "ProfilLog"("toifa", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "ProfilLog_toifa_amal_holat_idx"
  ON "ProfilLog"("toifa", "amal", "holat");

CREATE INDEX IF NOT EXISTS "KursMavzuUrinish_userId_testId_urinishRaqami_idx"
  ON "KursMavzuUrinish"("userId", "testId", "urinishRaqami" DESC);

CREATE INDEX IF NOT EXISTS "KursMavzuUrinish_userId_holat_urinishRaqami_idx"
  ON "KursMavzuUrinish"("userId", "holat", "urinishRaqami");

CREATE INDEX IF NOT EXISTS "IlovaKirishKod_turi_kod_holat_tugashVaqti_idx"
  ON "IlovaKirishKod"("turi", "kod", "holat", "tugashVaqti");

CREATE INDEX IF NOT EXISTS "IlovaKirishKod_tugashVaqti_idx"
  ON "IlovaKirishKod"("tugashVaqti");

CREATE INDEX IF NOT EXISTS "KursDuel_birinchiUserId_holat_idx"
  ON "KursDuel"("birinchiUserId", "holat");

CREATE INDEX IF NOT EXISTS "KursDuel_ikkinchiUserId_holat_idx"
  ON "KursDuel"("ikkinchiUserId", "holat");

CREATE INDEX IF NOT EXISTS "KursDuel_golibUserId_holat_kursId_idx"
  ON "KursDuel"("golibUserId", "holat", "kursId");

CREATE INDEX IF NOT EXISTS "Tolov_userId_kursId_holat_createdAt_idx"
  ON "Tolov"("userId", "kursId", "holat", "createdAt");

CREATE INDEX IF NOT EXISTS "Tolov_manba_yaratilganMs_idx"
  ON "Tolov"("manba", "yaratilganMs");

CREATE INDEX IF NOT EXISTS "KursQollanmaOqish_userId_oxirgiHeartbeatAt_idx"
  ON "KursQollanmaOqish"("userId", "oxirgiHeartbeatAt");

CREATE INDEX IF NOT EXISTS "IlovaArenaLpJurnal_userId_oyin_yaratilganAt_idx"
  ON "IlovaArenaLpJurnal"("userId", "oyin", "yaratilganAt" DESC);
