-- Bosqich 2.14: Xavfsizlik, yaxlitlik va yuqori bosim indekslari (100% additiv va idempotent)

-- 1. KursAudioTinglash: server-side updatedAt ustuni (Audio XP 3 soniyalik eksploytini yopadi)
ALTER TABLE "KursAudioTinglash"
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 2. Certificate: foydalanuvchi o'chirilganda QR-tasdiqlangan sertifikatlar saqlanib qolsin (SetNull)
ALTER TABLE "Certificate" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "Certificate" DROP CONSTRAINT IF EXISTS "Certificate_userId_fkey";
ALTER TABLE "Certificate"
  ADD CONSTRAINT "Certificate_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 3. AuditLog: admin o'chirilganda audit tarixi yo'qolmasin va P2003 bloklamasin (SetNull)
ALTER TABLE "AuditLog" ALTER COLUMN "adminId" DROP NOT NULL;
ALTER TABLE "AuditLog" DROP CONSTRAINT IF EXISTS "AuditLog_adminId_fkey";
ALTER TABLE "AuditLog"
  ADD CONSTRAINT "AuditLog_adminId_fkey"
  FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 4. Yuqori yuklama va ijtimoiy/ustoz so'rovlari uchun yetishmayotgan indekslar
CREATE INDEX IF NOT EXISTS "Account_userId_idx" ON "Account"("userId");
CREATE INDEX IF NOT EXISTS "QuizResult_userId_completedAt_idx" ON "QuizResult"("userId", "completedAt");
CREATE INDEX IF NOT EXISTS "QuizResult_userId_isHidden_percentage_idx" ON "QuizResult"("userId", "isHidden", "percentage" DESC);
CREATE INDEX IF NOT EXISTS "MsUrinish_userId_boshlanganVaqt_idx" ON "MsUrinish"("userId", "boshlanganVaqt");
CREATE INDEX IF NOT EXISTS "Friendship_user2Id_idx" ON "Friendship"("user2Id");
CREATE INDEX IF NOT EXISTS "FriendRequest_receiverId_status_idx" ON "FriendRequest"("receiverId", "status");
CREATE INDEX IF NOT EXISTS "FriendRequest_senderId_createdAt_idx" ON "FriendRequest"("senderId", "createdAt");
CREATE INDEX IF NOT EXISTS "Follow_followingId_idx" ON "Follow"("followingId");
CREATE INDEX IF NOT EXISTS "ForumPost_authorId_createdAt_idx" ON "ForumPost"("authorId", "createdAt");
CREATE INDEX IF NOT EXISTS "ForumPost_parentId_status_idx" ON "ForumPost"("parentId", "status");
CREATE INDEX IF NOT EXISTS "LabTransaction_turi_createdAt_idx" ON "LabTransaction"("turi", "createdAt");
CREATE INDEX IF NOT EXISTS "Message_conversationId_oqilgan_senderId_idx" ON "Message"("conversationId", "oqilgan", "senderId");
CREATE INDEX IF NOT EXISTS "Message_createdAt_idx" ON "Message"("createdAt");
CREATE INDEX IF NOT EXISTS "DoskaSessiya_userId_holat_tugaydi_idx" ON "DoskaSessiya"("userId", "holat", "tugaydi");
CREATE INDEX IF NOT EXISTS "TeacherStudent_groupId_holat_idx" ON "TeacherStudent"("groupId", "holat");
CREATE INDEX IF NOT EXISTS "TeacherGroup_teacherId_idx" ON "TeacherGroup"("teacherId");
CREATE INDEX IF NOT EXISTS "Announcement_groupId_createdAt_idx" ON "Announcement"("groupId", "createdAt");
CREATE INDEX IF NOT EXISTS "Announcement_teacherId_idx" ON "Announcement"("teacherId");
CREATE INDEX IF NOT EXISTS "TeacherQuizAttempt_quizId_studentId_completedAt_idx" ON "TeacherQuizAttempt"("quizId", "studentId", "completedAt");
CREATE INDEX IF NOT EXISTS "TeacherQuizAttempt_completedAt_idx" ON "TeacherQuizAttempt"("completedAt");

-- 5. NULL qiymatli ustunlarda dublikatlarni yopuvchi qisman (partial) noyob indekslar
CREATE UNIQUE INDEX IF NOT EXISTS "MsUrinish_jadval_user_imtihon_uq"
  ON "MsUrinish" ("userId", "imtihonId")
  WHERE "userId" IS NOT NULL AND "imtihonId" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "TeacherStudent_no_group_uq"
  ON "TeacherStudent" ("teacherId", "studentId")
  WHERE "groupId" IS NULL;
