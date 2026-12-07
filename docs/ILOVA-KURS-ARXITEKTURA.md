# `/ilova/kurs` — Ilova Arxitekturasi va Qo'llanmasi (SI va Dasturchilar uchun)

Ushbu hujjat kelajakdagi SI agentlari va dasturchilar **JDA Kimyo** ilovasining tuzilishi, dizayn tizimi, kirish oqimi va xomashyodan bazaga yuklash zanjirini **bitta o'qishda** tushunishi uchun yozilgan. Loyiha qoidalari uchun avval [AGENTS.md](../AGENTS.md) ni o'qing.

---

## 1. Umumiy arxitektura va asosiy fayllar

- **Manzil:** `app/ilova/kurs/` (Next.js 16 App Router PWA, scope `/ilova/kurs`, service worker: `public/ilova-sw.js`).
- **Ikonkalar va manifest:** `public/ilova/kurs/manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`.
- **3D/Glass illyustratsiyalar:** `public/ilova/kurs/rasmlar/` (`hero-kolba.png`, `molekula-emerald.png`, `organika-benzol.png`).
- **Holat menejmenti:** `app/ilova/kurs/useIlovaKursHolat.js` (`SWR` uslubida lokal kesh + `/api/ilova/kurs/holat` sinxronizatsiyasi, hardware Back tugma boshqaruvi, `tema`, `maqsadKurs`, `sessionStorage` kirish splash).
- **Tema tizimi:** `.jda-ilova-qobiq[data-tema="light" | "dark"]` — `app/ilova/kurs/layout.js` ichidagi yagona CSS tokenlar (`--ilova-bg`, `--ilova-surface`, `--ilova-card`, `--ilova-border`, `--ilova-text`, `--ilova-muted`, `--ilova-accent`).

---

## 2. Ikkita fon (`Light Frost` va `Dark Obsidian`)

- **Dark Obsidian-Emerald (`data-tema="dark"`):** Chuqur tungi fon (`#060911`) va zumrad-osmon urgu (`#10b981` / `#38bdf8`).
- **Light Frost (`data-tema="light"`):** Muzli oq-ko'k kunlik fon (`#eef5fb`), shaffof oq glass kartalar (`rgba(255,255,255,0.88)`) va to'q zumrad tugmalar (`#059669`).
- **Almashtirish:** Yuqori headerdagi Quyosh/Oy tugmasi, kirish ekrani (`IlovaAuthEkrani`) va `Profil` bo'limi (`IlovaProfilModalVaTelegram`) orqali istalgan payt almashtiriladi (`localStorage`: `jda_ilova_tema_v1`).

---

## 3. Kirish, Onboarding va 3 kunlik sinov oqimi

1. **Kirish animatsiyasi (`IlovaKirishAnimatsiya.jsx`):** `4.9s` kirish animatsiyasi `sessionStorage` (`jda_ilova_kirish_sessiya_v2`) orqali **har yangi ilova sessiyasida 1 marta** ko'rinadi (ichki navigatsiyada takrorlanmaydi; `Profil` dan qayta ko'rish mumkin).
2. **Kirish (`IlovaAuthEkrani.jsx` + `IlovaAuthTelegramQr.jsx`):**
   - Asosiy tezkor yo'l — **Telegram orqali 1 bosishda kirish** (`tg_boshla` + polling).
   - Kompyuter uchun **QR kod**, shuningdek `Login/Parol`, `Email OTP` va `Yangi hisob`.
3. **Moslash (`IlovaMoslashModal` / `IlovaBoshSahifa`):** Yangi kirgan foydalanuvchi birinchi marta `Light / Dark` mavzusini hamda asosiy yo'nalishini (`Kimyo 0 dan`, `Organik kimyo`, `Test va Duel`) tanlashi mumkin.
4. **3 kunlik sinov (`/api/ilova/kurs/sinov/route.js`):** Telegram ulangan foydalanuvchi uchun **`kimyo-0-dan-1-chorak`** kursining `1..3`-darslarini ochadi (`sinovHuquqi` — har bir Telegram `chatId` ga 1 marta).

---

## 4. Kurslar daraxti va Xomashyo -> Baza pipeline'i

- **7 bosh turkum (`lib/ilova-daraxt.js`):** `kimyo-0-dan` (`1-chorak`, `2-chorak`), `organik-kimyo-0-dan` (`1-chorak`, `2-chorak`), `quiz-testlar`, `masala-darslari`, `elementlar-kimyosi`, `kimyoviy-reaksiyalar`, `audio-kitoblar`.
- **Xomashyo joylashuvi:** `D:\Desktop\Kimyo 0 dan\` (`01_chorak/`, `02_chorak/`, `Organika 0 dan/1 chorak/`).
- **Yuklash skripti:** `scripts/chorak2-yuklash.mjs "<papka>" --kurs <slug> --apply`
  - Avval `savollar_banki.json` (`lib/ilova-kurs.js` -> `savollarniNormallashtir`) va `tezkor_import.json` + `vaqt_kodlari_va_metodika.json` (`lib/ilova-masala-v1.js`) sifat auditidan o'tkaziladi (HTML teglar va uzun-javob xatosini bloklaydi).
  - Video -> **Cloudflare R2** (`KursVideo`), PDF -> **Vercel Blob** (`KursQollanma`), Test savollari -> **`KursSavolBank` + `KursMavzuTest`** (40 tadan har urinishda tasodifiy 20 ta), Masala -> **`KursMasalaToplam` + `KursMasalaSavol`**.

---

## 5. Xavfsizlik va Server Hakamligi

- Video progress, test taymeri (`muddatTugagan`), **3x80% kalit qulfi**, **24 soatlik TOP-5 (+100 XP gacha)**, **1v1 Duel (+15 XP)** va **v1 Masala daftar tekshiruvi** to'liq server tomondan nazorat qilinadi (`docs/AUDIT-ILOVA-KURS.md` va `test/ilova-kurs*.test.js` dagi 52+ xatti-harakat testlari).
