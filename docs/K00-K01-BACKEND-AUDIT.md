# JDA Kimyo — K00 (backend) va K01 audit hisoboti

15.12.2026 · Backend Core (`Antigravity`) · Mustaqil audit (`Codex`) uchun dalillar hujjati.  
Baza holati: mahalliy `main`, `HEAD 711a2f0` (`main...origin/main [ahead 1]`). Deploy qilinmagan, API manzillari ko‘chirilmagan, frontend/dizayn fayllariga tegilmagan, bazadagi haqiqiy yozuvlar o‘zgartirilmagan.

---

## 1. Mavjud backend arxitekturasi auditi

### 1.1 O‘quvchi API manzillari (`app/api/ilova/kurs/*`) — 17 ta route
| Manzil | Metodlar | 1-bosqich (`ILOVA_BEPUL_BOSQICH !== 'false'`) holati | Autentifikatsiya |
|---|---|---|---|
| `/api/ilova/kurs/holat` | `GET` | Mehmonga `authenticated: false`, karta/kurs yopiq; kirgan foydalanuvchiga faqat bepul testlar, tasdiqlangan `bepul=true` audiolar va global (`kursId: null`) e’lonlar | `ilovaSessiyaOl` (NextAuth cookie + Bearer) |
| `/api/ilova/kurs/auth` | `GET, POST` | Ochiq: `tg_boshla`, `email_kod_yubor`, `email_kod_tekshir`, `royxat`, `qr_boshla`, `mobil_token_ol`, `qr_tasdiqla`, `qr_kod_tasdiqla` | Ochiq / `ilovaSessiyaOl` (`qr_*tasdiqla`) |
| `/api/ilova/kurs/test` | `POST` | Faqat `sinf`/`abituriyent` faol, `majburiyVideoId: null` va dars zanjiriga bog‘lanmagan testlar (`boshlash`, `saqlash`, `yakunlash`, `tahlil`); kurs testi `403` | `ilovaSessiyaOl` |
| `/api/ilova/kurs/mashq` | `GET, POST` | Faqat bepul ochiq testlarning xato va saqlangan savollari; kurs testi `403` | `ilovaSessiyaOl` |
| `/api/ilova/kurs/savol-shikoyati` | `POST` | Faqat bepul ochiq testlar bo‘yicha shikoyat; kurs testi `403` | `ilovaSessiyaOl` |
| `/api/ilova/kurs/duel` | `GET, POST` | Faqat `bepul_duel` guruhlari (`sinf` / `abituriyent`, >= 5 savol); pullik kurs duellari `403` | `ilovaSessiyaOl` |
| `/api/ilova/kurs/reyting` | `GET` | Faqat bepul ochiq testlarning `mavzuReyting` (TOP-5 mukofot/XP va’dalarisiz); `umumiyReyting: []`, kurs testi `403` | `ilovaSessiyaOl` |
| `/api/ilova/kurs/audio` | `GET, POST` | Faqat `bepul: true` va `holat: 'faol'` boblar (barcha diktor ovozlari va progress bilan); `bepul: false` barcha rollarga (admin/eski obunachi ham) `403` | `ilovaSessiyaOl` |
| `/api/ilova/kurs/profil` | `POST` | Ochiq: `fullName`, `university`, `bio` tahrirlash | `ilovaSessiyaOl` |
| `/api/ilova/kurs/elon/tasdiq` | `POST` | Faqat `kursId: null` (global) e’lonlar; kurs e’lonlari `403` | `ilovaSessiyaOl` |
| `/api/ilova/kurs/push` | `GET, POST, DELETE` | 1-bosqichda `obunachimi: false`, `POST` `403` bilan yopiq | `ilovaSessiyaOl` |
| `/api/ilova/kurs/sinov` | `POST` | `403` (`sabab: 'bepul_bosqich'`) — sinov, DB yozuv va TG xabar yo‘q | `ilovaSessiyaOl` |
| `/api/ilova/kurs/tolov` | `GET, POST` | `403` (`sabab: 'bepul_bosqich'`) — buyurtma/chek yuklash yopiq | `ilovaSessiyaOl` |
| `/api/ilova/kurs/tolov/webhook` | `POST` | Tashqi Payme/Click adapteri (kalitsiz `503`); 1-bosqichda yangi buyurtma ochilmaydi | Payme Basic / Click MD5 |
| `/api/ilova/kurs/video` | `GET, POST` | `403` — barcha videolar yopiq | `ilovaSessiyaOl` |
| `/api/ilova/kurs/qollanma` | `GET, POST` | `403` — barcha PDF qo‘llanmalar yopiq | `ilovaSessiyaOl` |
| `/api/ilova/kurs/masala` | `GET, POST` | `403` — daftar va masala tekshiruvi yopiq | `ilovaSessiyaOl` |

### 1.2 Admin API manzillari (`app/api/admin/ilova-kurs/*`) — 12 ta route
- `route.js`, `audio/route.js`, `bildirishnoma/route.js`, `fayl/route.js`, `masala/route.js`, `qollanma/route.js`, `savol-bank/route.js`, `savol-shikoyati/route.js`, `tahlil/route.js`, `test/[id]/route.js`, `tolov/route.js`, `video/route.js`.
- Kontent tayyorlash vositalari saqlangan; RBAC (`checkAdminAuth` + `adminCsrfTekshir`) ishlaydi.

### 1.3 Yordamchi modullar va cronlar
- Yagona ruxsat manbai: `lib/ilova-bepul.js` (`ILOVA_BEPUL_BOSQICH !== 'false'` sukut bo‘yicha `true`).
- Sessiya ko‘prigi: `lib/ilova-sessiya.js` -> `lib/api-auth.js` (NextAuth JWT cookie `Path=/` + Mobil Bearer JWT).
- Cron dispetcherlari: `app/api/cron/ertalab/route.js`, `app/api/cron/yangi-kun/route.js`, `app/api/cron/ilova-kechki/route.js` (va `.github/workflows/ilova-kechki-eslatma.yml`).

---

## 2. `/ilova/kurs` ga bog‘langan barcha server manzillari ro‘yxati

Hozircha hech biri ko‘chirilmadi (K04/K05 bosqichlarida kelishilgan tartibda yangilanadi):

| Fayl | Qator(lar) | Bog‘lanish turi | Joriy qiymat |
|---|---|---|---|
| `lib/ilova-kurs-auth.js` | 112, 254, 270 | Telegram bot kirish tugmalari | `${SAYT}/ilova/kurs`, `${SAYT}/ilova/kurs?tg=kirish` |
| `app/api/telegram/webhook/route.js` | 515, 695, 729 | Telegram bot ulash/qaytish tugmalari | `${SAYT}/profil/telegram?...&qaytish=ilova`, `${SAYT}/ilova/kurs?tab=profil&tg=profil` |
| `lib/qr-skaner.js` | 87–96 | QR havola parseri (ichki oq ro‘yxat) | `/^\/ilova\/kurs\/qr\/([A-Za-z0-9_-]{10,128})\/?$/` -> `/ilova/kurs/qr/${token}` |
| `lib/ilova-kreativ-eslatma.js` | 6–8, 15–18 | Push/TG ikonka va chuqur havolalar | `/ilova/kurs/icon-192.png`, `/ilova/kurs/maskot-asabiy-banner.png`, `/ilova/kurs?tab=reyting\|duel\|testlar` |
| `lib/ilova-bildirishnoma.js` | 85, 128, 195–197, 527, 615 | Web Push & Telegram fallback + duel chaqiruv | `/ilova/kurs`, `/ilova/kurs?duel=${kod}` |
| `app/api/ilova/kurs/push/route.js` | 181 | Sinov push havolasi | `/ilova/kurs?tab=profil` |
| `app/api/ilova/kurs/sinov/route.js` | 246 | 3 kunlik sinov TG xabari (2-bosqich) | `https://www.jdakimyo.uz/ilova/kurs` |
| `lib/ilova-tolov.js` | 355, 363, 374 | To‘lov tasdiq/rad bildirishnomalari (2-bosqich) | `/ilova/kurs`, `https://www.jdakimyo.uz/ilova/kurs` |
| `app/api/admin/ilova-kurs/route.js` | 792, 806 | Admin a’zolik ochish bildirishnomasi (2-bosqich) | `/ilova/kurs`, `https://www.jdakimyo.uz/ilova/kurs` |
| `app/api/ilova/kurs/audio/route.js` | 231 | Audio oqim proxy fallback URL | `/api/ilova/kurs/audio?audioId=...&stream=1` |
| `app/api/ilova/kurs/qollanma/route.js` | 211 | PDF oqim proxy URL | `/api/ilova/kurs/qollanma?id=...&stream=1` |
| `lib/ilova-push-client.js` | 80–81, 110, 125, 146, 174–207 | Mijoz SW scope va push API | `scope: '/ilova/kurs'`, `/api/ilova/kurs/push` |
| `next.config.mjs` | 173–177 | SW ruxsat sarlavhasi | `source: '/ilova-sw.js'`, `Service-Worker-Allowed: '/'` (K05 da `/ilova` ga toraytirishni baholash kerak) |

---

## 3. Yangi `/ilova` arxitekturasiga ko‘chishdagi backend muammolari

1. **Qattiq kodlangan qaytish havolalari:** Telegram kirish (`lib/ilova-kurs-auth.js`), Telegram ulash (`app/api/telegram/webhook/route.js`), Push/Duel (`lib/ilova-bildirishnoma.js`, `lib/ilova-kreativ-eslatma.js`) bitta `SAYT + '/ilova/kurs'` satrini yuboradi. K04 da `/ilova` va `/ilova/kurs` o‘rtasida ikki tomonlama mosliksiz almashtirilsa, eski o‘rnatilgan PWA foydalanuvchilari brauzer oynasiga tushib qoladi.
2. **QR skaner oq ro‘yxati (`lib/qr-skaner.js`):** Hozir faqat `/ilova/kurs/qr/<token>` naqshini taniydi. Yangi `/ilova/qr/<token>` sahifasi ochilishidan oldin ikkala naqshni qabul qiladigan qilib kengaytirilishi shart.
3. **`Service-Worker-Allowed: '/'` sarlavhasi (`next.config.mjs:175`):** Hozir SW uchun ildiz `/` ruxsati berilgan; K05 da SW scope aynan `/ilova` ga o‘tganda admin va asosiy saytni egallamasligi uchun `Service-Worker-Allowed: '/ilova'` (yoki eski scope migratsiyasi davrida ehtiyotkor o‘tish) alohida tekshirilishi kerak.
4. **Duel push bildirishnomasi (`duelRaqibKirdiBildir`):** Hozir `kursOquvchisigaTelefongaYubor` ichida `obunachiFaolmi` tekshiruvi bor — 1-bosqichda bepul foydalanuvchilarga duel chaqiruv push/TG bormaydi, lekin eski 1 ta faol obunachiga borishi mumkin (`havola: /ilova/kurs?duel=...`). K04/K05 da bepul foydalanuvchilar uchun duel bildirishnomasi siyosati aniq belgilanishi kerak.
5. **Eski `IlovaKirishKod` tozalash yo‘qligi:** Ulangan bazada muddati o‘tgan `qr` (39 ta `kutilmoqda`) va `telegram` yozuvlari yig‘ilib bormoqda; 1000+ foydalanuvchida davriy tozalash (cron yoki ehtimoliy cleanup) kerak bo‘ladi.

---

## 4. Bepul testlar, duel, reyting va audio — K01 server tayyorligi

### 4.1 Kod darajasi tayyorligi
- **Bepul testlar:** Server darajasida `sinf` (5–11) va `abituriyent` turlari ajratilgan, `kurs` testlari, `majburiyVideoId` va ketma-ket dars/video/PDF/masala bog‘langan testlar qat’iy filtrlanadi (`lib/ilova-bepul.js`). Takroriy yakunlashda XP dublikat bo‘lmaydi (`updateMany holat: 'jarayonda'`).
- **Duel:** `kurslar[]` elementlari `{ id, slug, nomi, testTuri, sinf? }` formatida va `duel.kursId` bilan mos; kamida 5 yaroqli savol talab qilinadi; bloklangan raqib va yopiq guruhlar rad etiladi.
- **Reyting:** Bepul testlar uchun `tanlanganTest.id` va `mavzuReyting.top5` qaytadi; mukofot/XP va’dalari olib tashlangan (`umumiyReyting: []`, `mukofotOlganlar: []`); cron orqali bepul testlarga 24s TOP-5 XP berilishi tuzatildi.
- **Audio:** Faqat `bepul: true` va `holat: 'faol'` boblar ochiladi; barcha diktor ovozlari bir bob ruxsatiga bo‘ysunadi; `kursId` audio ildiz tuguniga (`audio-kitoblar`) moslanadi; `bepul: false` bob barcha rollarga (shu jumladan admin va eski obunachiga) `403`.

### 4.2 Ulangan baza holati (faqat o‘qish, 15.12.2026) — **K01 TO‘SIG‘I**
- `20261215133500_ilova_bepul_bosqich` migratsiyasi bazaga tushgan (`2026-12-15T08:32:10Z`).
- Foydalanuvchilar: `225`; faol `KursAzolik`: `1` (saqlangan).
- `KursMavzuTest`: `45` ta faol testning **barchasi `testTuri = 'kurs'`, `sinf = null`**.
  - `sinf` testlari: **0 ta**
  - `abituriyent` testlari: **0 ta**
  - Bepul duel guruhlari (>= 5 savol): **0 ta**
- `KursAudio`: `34` ta faol bobning **barchasi `bepul = false`** (`136` ta diktor ovozi mavjud).
  - Tasdiqlangan `bepul = true` audiobob: **0 ta**

**Xulosa (K01):** Kod va ruxsat qoidalari bo‘sh katalogda ham toza ishlaydi, lekin `ILOVA-KOCHISH-REJASI.md` dagi K01 qabul sharti («ikkala bepul test turi, har duel guruhi uchun kamida 5 yaroqli savol va tasdiqlangan audiobob») ulangan bazada kontent yo‘qligi sababli **hali to‘liq bajarilmagan (to‘siq: kontent egasining tasdig‘i kerak)**. Mavjud testlar bepulga aylantirilmadi va baza yozuvlari o‘zgartirilmadi.

---

## 5. Telegram, QR, sessiya va akkauntlarning `/ilova` ga moslashish rejasi (K04 uchun)

1. **Sessiya va akkauntlar (hech narsa uzilmaydi):**
   - NextAuth JWT cookie (`Path=/`) va `Authorization: Bearer` (`lib/ilova-sessiya.js` -> `lib/api-auth.js`) marshrutga bog‘lanmagan: `/ilova` va `/ilova/kurs` bitta hisob, bitta sessiya va bitta `ilova-kod` providerini ishlatadi.
   - `lib/auth-tekshiruv.js` dagi `xavfsizQaytishManzili` va `nextAuthYonaltirishManzili` `/ilova` va `/ilova/*` nisbiy yo‘llarini allaqachon xavfsiz qabul qiladi.
2. **1-bosqich (qabul qilishni kengaytirish, eski manzilni saqlash):**
   - `lib/qr-skaner.js`: `/ilova/kurs/qr/<token>` bilan birga `/ilova/qr/<token>` naqshini ham tanish.
   - Frontendda `/ilova` qobig‘i `?tg=kirish`, `?tg=profil`, `?duel=<KOD>` va `/ilova/qr/<token>` marshrutlarini `/ilova/kurs` bilan bir xil bir martalik token almashish qoidasida qabul qilsin (takroriy splash yoki qayta sakrashsiz).
   - `app/profil/telegram/page.js`: `?qaytish=ilova` parametrida yangi manzilga qaytishni K04 da kelishish (hozir `/ilova/kurs?tab=profil`).
3. **2-bosqich (yangi havolalarni tarqatish — faqat K02/K03/K04 qabulidan keyin):**
   - `lib/ilova-kurs-auth.js` (`ilovaTelegramTasdiqla`): qaytish URLini muhit/konstanta orqali markazlashtirib `/ilova?tg=kirish` ga o‘tkazish (yoki `IlovaKirishKod` ga manba yo‘lini yozmasdan yagona `/ilova` ga yo‘naltirish, chunki `/ilova` va `/ilova/kurs` bitta SW/origin sessiyasini bo‘lishadi).
   - `app/api/telegram/webhook/route.js:729`: `/ilova/profil?tg=profil` ga o‘tkazish.
   - `lib/ilova-bildirishnoma.js` va `lib/ilova-kreativ-eslatma.js`: `xabarManzili()` ni `/ilova/testlar`, `/ilova/duel`, `/ilova/reyting`, `/ilova/profil` ga o‘tkazish; duel chaqiruvini `/ilova/duel?duel=<KOD>` ga moslash.
   - Eski havolalar (`/ilova/kurs?duel=...`, `/ilova/kurs/qr/[token]`, `/ilova/kurs?tab=...`) 301/308 siz umumiy qobiqda ishlashda davom etadi.

---

## 6. 1000+ foydalanuvchi uchun unumdorlik tahlili

> **Eslatma:** Ushbu bo‘limdagi 1000+ foydalanuvchi bo‘yicha xulosalar kod va DB so‘rovlari arxitektura tahliliga asoslangan; jonli yuklama testi (load test) hali o‘tkazilmagan.

### 6.1 Ushbu vazifada tuzatilgan muammolar
1. **Duel polling va javob berishdagi og‘ir katalog skanerlash + `FOR UPDATE` qulfi (`app/api/ilova/kurs/duel/route.js`, `lib/ilova-bepul.js`):**
   - Avval har bir `GET /api/ilova/kurs/duel?id=...` (2 soniyalik polling!) va `POST javob` so‘rovida `bepulDuelGuruhlariniYukle` barcha testlar `savollar` JSON’i + `KursSavolBank` + N+1 `kurs.findUnique` chaqirar, `duelVaqtniSiljit` esa har poll’da `FOR UPDATE` tranzaksiyasi ochardi.
   - Endi `GET ?id=/kod=`, `POST javob`, `POST bekor` katalog yuklamaydi (bitta `kurs` relation tekshiruvi); `duelVaqtniSiljit` muddat tugamagan 95% holatda faqat 1 ta o‘qish so‘rovi bilan qaytadi; `bepulDuelGuruhlariniYukle` esa guruh kurslarini bitta `findMany` bilan oladi; 1-bosqichda `duelRaqibKirdiBildir` ortiqcha DB/noteng bildirishnomasi o‘chirildi.
2. **Reytingda katta JSON ustunlarini ortiqcha tortish (`lib/ilova-kurs-reyting.js`, `app/api/ilova/kurs/reyting/route.js`, `app/api/ilova/kurs/test/route.js`):**
   - `kursTestReytinginiOl` barcha 1000+ urinish uchun `savolTartibi`, `variantTartibi` va `javoblar` JSON’larini bazadan tortib olayotgan edi. Aniq `select` qo‘yildi va 1-bosqichda keraksiz `kursTopMukofot` so‘rovi (`mukofotsiz: true`) olib tashlandi.
3. **Mashq API da ortiqcha `KursSavolBank` skaneri (`app/api/ilova/kurs/mashq/route.js`):**
   - `savolBankDanSoni === 0` bo‘lgan testlarda ham butun kurs savol banki o‘qilayotgan edi — faqat bankli/bo‘sh testlar uchun so‘raladigan qilindi.
4. **`GET /api/ilova/kurs/holat` cold-start DB yozuvi va pullik tarix o‘qishlari (`app/api/ilova/kurs/holat/route.js`):**
   - 1-bosqichda har cold-startda `yettiKategoriyaTaminla()` chaqirilishi olib tashlandi (faqat audio ildiz tuguni umuman yo‘q bo‘lgan bo‘sh bazada zaxira sifatida ishlaydi); urinishlar, belgilar va audio tinglashlar faqat ochiq bepul ID lar kesimida so‘raladi (bo‘sh katalogda 0 ta ortiqcha so‘rov).
5. **`GET /api/ilova/kurs/auth` maktab NAT IP polling cheklovi (`app/api/ilova/kurs/auth/route.js`):**
   - Avval bitta NAT IP ga `120/min` qo‘yilgani uchun bir sinfdan 5+ o‘quvchi bir vaqtda Telegram/QR kirish qilganda `429` ga urilar edi. Endi avval `token` bo‘yicha `60/min`, keyin maktab NAT ga mos `1200/min` IP chegarasi qo‘llanadi.
6. **`POST /api/ilova/kurs/audio` ko‘p nusxali serverless poygasi (`app/api/ilova/kurs/audio/route.js`):**
   - Mavjud yozuvni yangilashda `oxirgiTinglanganAt <= yangiVaqt` shartli `updateMany`, birinchi saqlash (`old = null`) holatida esa `upsert` o‘rniga `create` + `P2002` (noyob kalit ziddiyati) qayta o‘qish va shartli yangilash qo‘shildi — parallel Vercel nusxalarida ikkalasi ham `old = null` o‘qigan holatda ham kechikkan eski so‘rov (`21s`) yangiroq yozuvni (`24s`) ustidan yozib yubormaydi (`B4` kabi qisman maketlarda `upsert` zaxira yo‘li saqlangan).
7. **Muddati o‘tgan `IlovaKirishKod` tozalash (`app/api/cron/yangi-kun/route.js`):**
   - Tungi cronga `tugashVaqti < now - 24h` bo‘lgan eskirgan QR/Telegram/Email kirish kodlarini tozalash qo‘shildi.

### 6.2 Keyingi bosqichlar uchun qolgan unumdorlik kuzatuvlari (sxema/API o‘zgartirilmadi)
1. **`GET /api/admin/ilova-kurs/tahlil` (6 ta parallel `user.count`):** 1000+ foydalanuvchida ishlaydi; 5 000+ foydalanuvchidan oshganda kesishgan indekslar yoki yagona SQL agregatsiya kerak bo‘ladi.
2. **`kursTestReytinginiOl` xotirada tartiblash:** 1000–3000 urinishda aniq `select` bilan tezkor ishlaydi; 10 000+ urinish/test darajasida PostgreSQL `ORDER BY ... LIMIT 5` + alohida `COUNT` ga o‘tkazish tavsiya etiladi.

---

## 7. Tuzatilgan backend xatolari va dalillar

1. **`app/api/admin/ilova-kurs/tahlil/route.js` — Real bazada 100% HTTP 500 xato (`PrismaClientValidationError`):**
   - **Sabab:** `User` modelida mavjud bo‘lmagan `lastActiveDate`, `birinchiDuellar`, `ikkinchiDuellar` nomlari ishlatilgan (sxemada: `lastActive`, `duellarBirinchi`, `duellarIkkinchi`). Shuningdek, duel soni kelmaganida `null` o‘rniga `0` qaytarilgan.
   - **Isbot:** Real Neon bazada eski so‘rov `PrismaClientValidationError` berdi; tuzatilgan so‘rov muvaffaqiyatli o‘tdi.
2. **`lib/ilova-kurs-reyting.js`, `app/api/cron/ertalab/route.js`, `app/api/cron/yangi-kun/route.js`, `app/api/cron/ilova-kechki/route.js` — 1-bosqichda cron sizishi:**
   - **Sabab:** `top5MukofotlarniHisobla()` `testTuri: 'kurs'` filtrini qo‘ymagan va cronlar `ilovaFaqatBepulBosqichmi()` ni tekshirmagan — natijada bepul testlarga 24 soatdan keyin tasdiqsiz TOP-5 XP berilishi hamda eski obunachilarga yopiq pullik kurs eslatmalari ketishi mumkin edi.
   - **Tuzatish:** `top5MukofotlarniHisobla` da `test: { testTuri: 'kurs' }` filtri va uchala cronda 1-bosqich to‘sig‘i qo‘shildi.
3. **`app/api/ilova/kurs/duel/route.js` + `lib/ilova-bepul.js` — Faol bepul duelning o‘rtada `403` qotishi va katalog yuklanishi:**
   - **Sabab:** `GET ?id=`, `POST javob`, `POST bekor` amallari har safar joriy ochiq katalogga (`bepulDuel.guruhById`) qaragan — jang paytida test yopilsa duel `403` bo‘lib qotar, bekor ham qilib bo‘lmas, tarix ham yo‘qolar edi.
   - **Tuzatish:** `bepulDuelKursimi(kurs)` orqali mavjud xonalar tekshiriladi; faqat yangi xona yaratish/qo‘shilishda joriy katalog va savollar yaroqliligi tekshiriladi; `duelVaqtniSiljit` fast-path qilindi.
4. **`app/api/ilova/kurs/test/route.js`, `mashq/route.js`, `savol-shikoyati/route.js`, `app/api/admin/ilova-kurs/route.js` — Bepul testda `darsRaqam: 0` o‘rniga `tartib` o‘qilib ketishi:**
   - **Sabab:** `testDarsRaqaminiAjrat(test)` `darsRaqam === 0` ni e’tiborsiz qoldirib `tartib` raqamiga o‘tib ketar, natijada `savolBankDanSoni > 0` bo‘lgan bepul testlar `darsRaqam = 0` o‘rniga `darsRaqam = tartib` dan savol qidirar edi.
   - **Tuzatish:** Barcha joyda `Number.isInteger(test.darsRaqam) ? test.darsRaqam : testDarsRaqaminiAjrat(test)` yagona qoidasiga keltirildi.
5. **`app/api/ilova/kurs/duel/route.js` (`POST qoshilish`) — Eskirgan `kutmoqda` xonasiga kirish va 2 ta parallel duel xavfi:**
   - 10 daqiqadan oshgan `kutmoqda` xonasiga qo‘shilish `404` bilan to‘silib `bekor` qilinadi; yangi xonaga qo‘shilgach o‘quvchining o‘z eski `kutmoqda` xonasi yopiladi.
6. **`app/api/ilova/kurs/mashq/route.js` (`POST belgila`, `GET`) — `P2025` HTTP 500 poygasi va 1-bosqich belgi filtri:**
   - Yulduzchani olib tashlashda `deleteMany` / `P2025` himoyasi qo‘shildi; 1-bosqich `GET` da belgilar faqat ochiq bepul testlar kesimida o‘qiladi.
7. **`app/api/ilova/kurs/savol-shikoyati/route.js` — Qayta urinish dublikati va begona bank savoli himoyasi:**
   - `User FOR UPDATE` tranzaksiyasi + jarayon qulfi bilan dublikat `'yangi'` shikoyat yozilishi to‘sildi; `kursSavolBank` zaxira qidiruvi `savolBankDanSoni > 0` / `darsRaqam` / `urinishdaBormi` bilan chegaralandi.
8. **`app/api/ilova/kurs/tolov/webhook/route.js` — 1-bosqich to‘lov webhook to‘sig‘i:**
   - `ilovaFaqatBepulBosqichmi()` yoqilgan paytda Payme/Click webhook’lari `503` bilan to‘siladi.
9. **`app/api/ilova/kurs/auth/route.js` + `lib/ip-cheklov.js` — Maktab NAT IP kvotasi va validatsiya tartibi:**
   - `ilova_email` va `royxat` kvotasi faqat validatsiyadan o‘tgan/yaratilgan so‘rovlarda sanaladi; `ilova_tg` (`80/15 daq`) va `ilova_email` (`40/soat`) maktab NAT ga moslandi.
10. **`app/api/ilova/kurs/holat/route.js` — Ko‘p diktorli audio davomiyligi:**
    - `holat` da ham `audio/route.js` dagi kabi faol diktor (`ovozlar`) `davomiylikSoniya` si hisobga olinadi.
11. **`app/api/admin/ilova-kurs/tahlil/route.js` — Jadvalda faqat duel o‘ynagan bepul o‘quvchining `oxirgiFaollikAt` sanasi:**
    - Ro‘yxat so‘roviga `duellarBirinchi`/`duellarIkkinchi` oxirgi `yakunlanganAt` sanasi qo‘shildi (real Neon DB da faqat o‘qish bilan tasdiqlandi).
12. **`lib/ilova-kurs-reyting.js` — `moderator` roli reyting/TOP-5 dan chiqarilmagan edi:**
    - Barcha reyting/TOP-5 Prisma va SQL filtrlari `['admin', 'superadmin', 'moderator']` ga keltirildi.
13. **`app/api/admin/ilova-kurs/audio/route.js` — `ovoz_saqla` (`blob`) va `P2025`:**
    - `manbaTuri === 'blob'` da `audioUrl` HTTPS tekshiruvidan o‘tkaziladi (`null` saqlanishining oldi olindi); `P2025` da `404` qaytariladi.
14. **`app/api/telegram/webhook/route.js` (`sayt:tolov:`) — `isBanned` va 1-bosqich to‘sig‘i:**
    - Bloklangan admin rad etiladi va 1-bosqichda (`ilovaFaqatBepulBosqichmi()`) 1-klik «Tasdiqlash» tugmasi to‘siladi.
15. **`app/api/ilova/kurs/test/route.js` (`tozaJavoblar`) — `javoblar` JSON hajmi chegarasi:**
    - `javoblar` kalitlar soni `300` ta bilan cheklandi.
