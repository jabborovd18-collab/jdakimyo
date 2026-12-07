# JDA Kimyo (`/ilova/kurs`) — Dizayn Muhandisi Uchun Loyiha Brifingi

Ushbu hujjat loyihaning UI/UX dizayni ustida ishlaydigan **dizayn muhandisi (AI yoki frontend dizayner)** uchun tayyorlandi. Maqsad — mavjud biznes-mantiq, server xavfsizligi va testlarni buzmasdan, ilovani chinakam **zamonaviy 3D shaffof shisha (Liquid Glassmorphism)** va **kimyoviy laboratoriya estetikasiga** olib chiqish.

> **Boshlashdan oldin:** Albatta [AGENTS.md](../AGENTS.md) va [ILOVA-KURS-ARXITEKTURA.md](./ILOVA-KURS-ARXITEKTURA.md) fayllarini o‘qing.

---

## 1. Loyiha Nima Haqida?

**JDA Kimyo** — o‘zbek tilida kimyo fanini noldan va milliy sertifikat / olimpiada darajasigacha o‘rgatadigan ta’lim platformasi.

Asosiy fokus — **`/ilova/kurs`** manzilidagi yopiq mobil-birinchi **PWA kurs ilovasi** (`app/ilova/kurs/`):
- **Stek:** Next.js 16 (App Router) · React 18 · Tailwind CSS · Prisma 5 + PostgreSQL (Neon) · sof JavaScript (**TypeScript YO‘Q**).
- **Til:** Barcha UI matnlar, tugmalar, modal va kod izohlari **faqat o‘zbek tilida (lotin yozuvi)**. Kirill harflarini tasodifan aralashtirmang.
- **Muhim holat:** Backend API’lar, anti-cheat, to‘lov, video/PDF/test/masala/duel/reyting algoritmlari to‘liq tayyor va unit testlar bilan himoyalangan. **Siz faqat vizual dizayn, mikro-interaksiyalar, shisha/3D chuqurlik va mobil UX ustida ishlaysiz.**

---

## 2. Qayerda Dizayn Qilamiz? (Fayllar Xaritasi)

### A. Dizayn Tizimi va Umumiy Qobiq
| Fayl | Vazifasi |
|---|---|
| `app/ilova/kurs/layout.js` | Barcha CSS o‘zgaruvchilar (`--ilova-*`), `Dark Obsidian` va `Light Frost` rang tokenlari, `.jda-glass`, `.jda-shisha-hero`, `.jda-plita`, `.jda-oq-qolsin`, `.jda-bosish` va animatsiyalar |
| `app/ilova/kurs/IlovaKursIlova.jsx` | Asosiy ilova qobig‘i: orqa fondagi yorug‘lik sferalari (`z-0`), yopishqoq (sticky) yuqori sarlavha, 5 ta pastki navigatsiya tugmasi, barcha bo‘limlar konteyneri |
| `components/Ikon.jsx` | Standart chiziqli SVG ikonkalar (`Ikon nom="..."`) — **emoji o‘rniga ishlatiladi** |
| `components/ilova/KimyoIkonlar.jsx` | Kimyoviy ikonkalar (`duel`, `atom`, `katalizator`, `reaksiya`, `video`, `daftar` va h.k.) |
| `components/ilova/Kimyo3DRender.jsx` | Ko‘p qatlamli 3D SVG illyustratsiyalar (`Kubok3D`, `DuelQilich3D` va b.) |
| `public/ilova/kurs/rasmlar/` | Shaffof fonli 3D PNG aktivlar: `hero-kolba.png`, `molekula-emerald.png`, `organika-benzol.png` |

### B. Ilova Ekranlari (Foydalanuvchi Oqimi Tartibida)
1. **Kirish va Onboarding:**
   - `IlovaKirishAnimatsiya.jsx` — 4.9 soniyalik kirish splash animatsiyasi (`sessionStorage`).
   - `IlovaAuthEkrani.jsx` + `IlovaAuthTelegramQr.jsx` — Telegram 1-bosish, QR kod, Login, Email OTP, Yangi hisob.
   - `IlovaMoslashModal.jsx` — Birinchi kirishda `Yorug‘ / Tungi` fon va asosiy yo‘nalishni tanlash.
   - `IlovaReklamaSahifa.jsx` — Obunasiz foydalanuvchi uchun kurs vitrinasi va sinovga yo‘naltirish.
2. **Asosiy Tab (`Asosiy`):**
   - `IlovaBoshSahifa.jsx` — Hero banner (`hero-kolba.png`), tezkor ko‘rsatkichlar, kurs daraxtiga kirish, mashq bo‘limlari.
   - `IlovaKursDaraxtBolimi.jsx` — 7 toifali kimyo kurslari va chorak kartochkalari (`molekula-emerald.png`, `organika-benzol.png`).
   - `IlovaDarsYolagi.jsx` + `IlovaDarsNode.jsx` + `IlovaDarsBulutBloki.jsx` + `IlovaDarsSheet.jsx` — Duolingo/zanjir uslubidagi dars yo‘lagi, majburiy darslar va binafsha **`Ixtiyoriy` (`+ Maxsus`)** kuchaytirilgan masala darslari, pastdan ochiluvchi dars oynasi.
   - `IlovaVideolarBolimi.jsx`, `IlovaVideoPleyer.jsx`, `IlovaVideoVaqtSatri.jsx` — Video darslar ro‘yxati va himoyalangan pleyer.
   - `IlovaQollanmaPleyer.jsx` — PDF qo‘llanma ko‘ruvchisi.
   - `IlovaMasalaBolimi.jsx`, `IlovaMasalaModallar.jsx`, `IlovaMasalaNatijaKartasi.jsx` — Masala daftar topshirish, AI/v1 tekshiruv natijalari kartasi.
   - `IlovaAudioBolimi.jsx` — Audio kitoblar pleyeri.
   - `IlovaKursBolimRoyxat.jsx` — Bo‘limlar ro‘yxati.
3. **Testlar Tab (`Testlar`):**
   - `IlovaTestlarBolimi.jsx` — "Sinov laboratoriyasi" hero, holat filtrlari, har bir mavzu testi kartochkasi (ochiq, qulf, 3×80%, qizil holat).
   - `IlovaTestEkrani.jsx`, `IlovaTestNatijaEkrani.jsx`, `IlovaMashqEkrani.jsx` — Test yechish ekrani, natija tahlili, Xatolar/Saqlangan mashqlari.
4. **Duel Tab (`Duel`):**
   - `IlovaDuelBolimi.jsx` — 1v1 Kimyo Arena lobby, 6-belgili kod kiritish, oxirgi duellar tarixi.
   - `IlovaDuelJangEkrani.jsx` — Kutish ekrani, jonli 45 soniyali bellashuv, g‘alaba/durang/mag‘lubiyat va tahlil, `IlovaKimyoVositalariModal.jsx` (Mendeleyev jadvali).
5. **Reyting Tab (`Reyting`):**
   - `IlovaReytingBolimi.jsx` — `Mavzu TOP-5 (24s)` va `Umumiy Kurs XP` bo‘yicha `#1 / #2 / #3` Olimpiada shohsupasi va ishtirokchilar ro‘yxati.
6. **Profil Tab (`Profil`):**
   - `IlovaProfilBolimi.jsx` — 6-burchakli (`hexagon`) avatarli hero karta, `Kurs XP / Kurs o‘rni / Faol streak`, `Xatolar ustida / Saqlangan`, `Kursdagi o‘zlashtirish` 2×3 plitalari, `Mening kurslarim`, test tarixi.
   - `IlovaProfilModalVaTelegram.jsx` — `Kurs holati`, `Ilova ko‘rinishi (Yorug‘/Tungi)`, `QR skaner`, `Axborot markazi e'lonlari`, `Telegram hisob`, `Telefonga bildirishnomalar` (Kunlik va Test bildirishnomasi switchlari), `Profilni tahrirlash` modali, `Hisobdan chiqish`.
7. **Qo‘shimcha Modallar:**
   - `IlovaModallarQobiq.jsx`, `IlovaQrSkanerModal.jsx`, `IlovaTolovModal.jsx`.

---

## 3. Dizayn Tamoyillari va Foydalanuvchi Talablari

Loyiha egasi hozirgacha bergan asosiy vizual fikr-mulohazalar:

1. **Tekis 2D dan voz kechish — chinakam 3D shisha (`Liquid Glassmorphism`):**
   - O‘quvchi kartochkalarni 90% qop-qora to‘rtburchak quti emas, balki **orqasidan laboratoriya nurlari sizib turadigan muzli shaffof shisha**, ustida yorug‘ `specular rim` qirrasi, ko‘tarilgan 3D ichki plitalar (`jda-plita`) va chuqurlik soyasi bo‘lishini xohlaydi.
   - Orqa fonda skroll qilinganda shisha kartochkalar ostida nur sochib turadigan nur sferalari / kimyoviy atmosfera bo‘lishi muhim.
2. **Kimyoviy o‘ziga xoslik:**
   - Asosiy palitra: **Zumrad-yashil (`#10b981`) + Sian/Moviy (`#06b6d4` / `#38bdf8`) + Chuqur Obsidian (`#04090d`)**.
   - 6-burchakli (benzol/atom) shakllar, shisha kolba va molekula renderlari, nozik kristall/neon urg‘ular.
   - **Emoji ishlatmang** — faqat `Ikon`, `KimyoIkon`, `Kimyo3DRender` yoki maxsus SVG/3D PNG.
3. **390×844 Mobil Birinchi Tozalik:**
   - 2 ustunli qatorlarda matnlar `...` bilan bevaqt qirqilib ketmasligi kerak (masalan, `Xatolar ustida`, `80%+ bonus`, sozlama izohlari to‘liq o‘qilishi shart).
   - Tugmalar minimal tegish maydoni: `min-h-[44px]`.
4. **Ikki Mavzu (Dark Obsidian + Light Frost) Qoidasi:**
   - `app/ilova/kurs/layout.js` ichida `[data-tema="light"]` CSS qoidalari bor: oddiy `text-white` yozuvlar Light rejimda avtomatik to‘q rangga o‘tadi.
   - Agar siz doimiy to‘q yashil/gradient karta (`jda-shisha-hero` yoki yorqin tugma) yasasangiz va ichidagi yozuv Light rejimda ham **oq qolishi kerak** bo‘lsa, ota elementga albatta **`.jda-oq-qolsin`** sinfini qo‘ying!

---

## 4. Qat'iy Texnik Cheklovlar (Buzish Mumkin Emas)

1. **Server va Mantiq Fayllariga Tegmang:**
   - `lib/ilova-*.js`, `app/api/ilova/kurs/**` va `app/ilova/kurs/useIlovaKursHolat.js` ichidagi biznes mantiqni (XP, 3×80% qulf, `ixtiyoriy` `+ Maxsus` darslar qoidasi, anti-cheat taymer, `ilovaTestEslatma` / `ilovaKreativEslatma`) buzib qo‘ymang.
2. **Prop va Callback Nomlarini Saqlang:**
   - Komponentlar bir-biriga bog‘langan (`IlovaKursIlova.jsx` -> bolalar). Masalan, `dars.ixtiyoriy`, `tanlangan.dars`, `onTestOch`, `onMashq`, `onElonlarOch`, `onMoslashOch`, `onQrSkanerOch`, `testEslatmaToggle` kabi nomlar saqlansin.
3. **`backdrop-filter` Z-Index Tuzog‘i:**
   - Shisha kartalar (`backdrop-filter: blur(...)`) yangi stacking context ochadi. Agar karta ichida ochiluvchi ro‘yxat yoki tooltip bo‘lsa, boshqa kartalar ostida qolib ketmasligi uchun `createPortal(..., document.body)` yoki yuqori `z-*` ishlating.
4. **Service Worker (`public/ilova-sw.js`) Kesh Nomlari:**
   - Regressiya testi (`test/ilova-kurs-v3-regressiya.test.js`) aniq `jda-ilova-static-v4` va `jda-ilova-runtime-v4` nomlarini tekshiradi — bu nomlarni o‘zgartirmang.
5. **`<img>` vs `next/image`:**
   - Kichik lokal ikonka/3D PNG larda `<img>` ishlatilganda ESLint `@next/next/no-img-element` warning berishi mumkin, lekin **0 error** bo‘lishi shart. Katta yangi rasm qo‘shilsa hajmini optimallashtiring.

---

## 5. Tekshirish va Ishlatish Tartibi

Har bir dizayn paketidan keyin loyihani tekshirib ko‘rish uchun:

1. **Lokal preview server (mobil ko‘rik uchun `390×844`):**
   ```powershell
   npx next dev -p 3109
   ```
   Keyin brauzerda `http://localhost:3109/ilova/kurs` ni ochib ham **`☾ Tungi`**, ham **`☀ Yorug‘`** rejimda tekshiring (agar mahalliy ishlanmada eski SW keshi qolsa, Application -> Service Workers -> Unregister qiling).
2. **Sintaksis va o‘zgaruvchilar tekshiruvi (ESLint):**
   ```powershell
   npx --no-install eslint --rule "no-undef: error" app/ilova/kurs/<ozgargan_fayllar>
   ```
3. **Barcha Ilova Kurs unit testlari (52/52 o‘tishi shart):**
   ```powershell
   node --test test/ilova-kurs*.test.js
   ```
4. **Muhim eslatma:**
   - Mahalliy `npm run build` Windows’da Google Fonts tarmoq cheklovi yoki Prisma DLL bandligi tufayli to‘xtashi mumkin — asosiy tezkor tekshiruv `eslint` + `node --test` + haqiqiy mobil brauzer ko‘rigidir.
   - Loyiha egasining talabi: **har mayda o‘zgarishga Vercel deploy qilinmaydi** — katta dizayn paketi to‘liq tugab, ko‘zdan kechirilgach birga deploy qilinadi.
