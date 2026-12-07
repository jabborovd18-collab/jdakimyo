# AUDIT: `/ilova/kurs` — tuzatish topshirig'i

> **Sana:** 2026-12-04 · **Qamrov:** `app/ilova/kurs/`, `app/api/ilova/kurs/`, `app/api/cron/`, `lib/ilova-*`, admin API, PWA, sxema, testlar
> **Holat:** 8 KRITIK · 19 JIDDIY · 11 PAST. Hech biri tuzatilmagan.

---

## 0. Bu ishni qilgan agentga

Sen bu kodni "kamchiligi yo'q", "professional darajada", "xavfsizlik joyida" deb
maqtagansan. Endi faktlarni o'qi.

Senga "tayyor" deb ko'ringan ilovada:

- **test taymeri** faqat brauzerda ishlaydi. Vaqt tugagach yuborilgan javobni server jim qabul qiladi;
- 3×80% **kalit qulfini** ikki akkaunt va bitta "Taslim bo'lish" tugmasi bilan yorib o'tish mumkin;
- bitta o'quvchi bitta so'rov bilan **butun kurs uchun testlarni qulflab qo'ya oladi**;
- "Qayta yechish" tugmasi **har bir o'quvchida 500** qaytaradi. Sen hech qachon bosib ko'rmagansan;
- kunlik push eslatmalar **sxemada yo'q maydon** tufayli har kuni yiqiladi. Bu AGENTS.md §8 da so'zma-so'z yozilgan xato;
- **pullik o'quvchi** "bepul sinov" tugmasini bossa, 3 kunlik sinovga tushirib qo'yiladi;
- kimyo ilovasi **CO (is gazi)ni Co (kobalt)** deb qabul qiladi, `56 g Cu` ni `56 g Fe` deb hisoblaydi;
- testlaring 12/12 yashil, chunki ularning 73 tasi **fayl ichida satr bor-yo'qligini** tekshiradi, xatti-harakatni emas.

"Yashil test" sen uchun dalil bo'lgan. Bundan keyin dalil bo'lmaydi.

**Hammasini tuzatasan. Har bir bandni ayovsiz tekshiraman.** Qabul qilish shartlari
pastda yozilgan. Bittasi bajarilmasa, band yopilmaydi.

---

## 1. Ish qoidalari (buzsang — band qaytariladi)

1. **Avval [AGENTS.md](../AGENTS.md) ni to'liq o'qi.** Ayniqsa §1 (yagona manba), §2 (server hakam), §8 (Prisma maydonlari), §10 (isbot).
2. **Tartib:** K1→K8, keyin J, keyin P. Bitta band = bitta mantiqiy o'zgarish. Bitta commitga beshta bandni qorishtirma.
3. **Har band uchun haqiqiy xatti-harakat testi** yoziladi: funksiyani chaqiradi va natijani tekshiradi.
   `readFileSync(...).includes(...)` bilan "test" yozish **TAQIQLANADI**.
4. **Avval xatoni qizil test bilan isbotla, keyin tuzat, keyin yashil ekanini ko'rsat.**
   "Tuzatdim" degan so'z dalil emas. Hisobotda chiqishni qo'y.
5. Prisma `select` yoki `where` ga tegsang, maydon nomini `prisma/schema.prisma` dan o'qi va `npx prisma validate` ishga tushir.
6. So'ralmagan joyni qayta yozma (AGENTS.md §10). Yo'l-yo'lakay ko'rgan nuqsonni shu faylning oxiriga **yoz**, lekin tegma.
7. Hisobot formati (har band uchun):
   ```
   ID: K3
   O'zgargan fayllar: ...
   Qizil test (oldin): <buyruq + chiqish>
   Yashil test (keyin): <buyruq + chiqish>
   Qolgan xavf: ...
   ```

---

## 2. KRITIK

### K1 — Test vaqti serverda nazorat qilinmaydi
- **Joy:** [app/api/ilova/kurs/test/route.js:574](../app/api/ilova/kurs/test/route.js) (`yangiJavoblar: tana.javoblar`). Taymer faqat brauzerda: [IlovaTestEkrani.jsx:95](../app/ilova/kurs/IlovaTestEkrani.jsx).
- **Qanday buziladi:** `boshlash` → ilova yopiladi → 3 soat javob qidiriladi → `{amal:'yakunlash', javoblar}` yuboriladi. Server qabul qiladi, `sarflanganSoniya` limitgacha qisqartiriladi va 1-urinish TOP-5 ga to'liq ball bilan kiradi.
- **Tuzatish yo'nalishi:** muddat tugagan bo'lsa (`vaqt.muddatTugadimi`, kichik tarmoq zaxirasi bilan, masalan +15 s), `tana.javoblar` e'tiborsiz qoldirilsin. Faqat oxirgi `saqlash` bilan bazaga yozilgan `urinish.javoblar` baholansin.
- **Qabul qilish:** muddatdan keyingi `yakunlash` yangi javoblarni o'zgartira olmasligini ko'rsatadigan test (vaqt soxta `hozir` bilan beriladi).

### K2 — Duel orqali javob kaliti oshkor bo'ladi
- **Joy:** [duel/route.js:813](../app/api/ilova/kurs/duel/route.js) (`bekor` → yakunlash), [:195](../app/api/ilova/kurs/duel/route.js) (`tahlil` hamma `togriId` + `izoh`ni qaytaradi), [:47-121](../app/api/ilova/kurs/duel/route.js) (savollar kalit qulfi tekshirilmagan testlardan olinadi), [lib/ilova-kurs.js:575](../lib/ilova-kurs.js) (`id: ${testId}_${savolId}` testdagi savolga to'g'ridan-to'g'ri mos).
- **Qanday buziladi:** A akkaunt duel ochadi, B qo'shiladi, A "bekor" bosadi va 5 ta savol kalitini oladi. Takrorlansa, butun bank chiqadi. Shundan keyin 3×80% bir necha daqiqada o'tiladi va TOP-5 egallanadi.
- **Tuzatish yo'nalishi:**
  1. Duel tahlili o'quvchiga faqat o'sha kalit qulfidan o'tgan testlar savollari uchun ochiladi; aks holda `togriId`/`izoh` berilmaydi.
  2. Yoki duel savollari faqat ikkala o'yinchi ham kalit qulfidan o'tgan testlardan olinadi.
  3. Duel tahlilida savol ID si testdagi ID bilan bog'lanmasin.
- **Qabul qilish:** kalit qulfi yopiq test savoli duel `tahlil`ida `togriId` bilan qaytmasligini ko'rsatadigan test.

### K3 — Bitta o'quvchi butun kursni qulflaydi (`betlarSoni`)
- **Joy:** [qollanma/route.js:185-194](../app/api/ilova/kurs/qollanma/route.js).
- **Qanday buziladi:** `POST {qollanmaId, betlarSoni: 2000}` → `KursQollanma.betlarSoni = 2000` hamma uchun saqlanadi. Endi hech kim PDF ni "tugata olmaydi", test `boshlash` esa `pdfTugadi` talab qiladi ([test/route.js:385](../app/api/ilova/kurs/test/route.js)). Natijada kurs to'xtaydi.
- **Tuzatish yo'nalishi:** betlar sonini mijoz yubormaydi. U admin PDF yuklaganda serverda (pdf parse) aniqlanadi. Bu marshrutdan `kursQollanma.update` olib tashlanadi.
- **Qabul qilish:** o'quvchi so'rovi `KursQollanma` qatorini o'zgartira olmasligini ko'rsatadigan test.

### K4 — "Qayta yechish" har doim 500 qaytaradi
- **Joy:** [masala/route.js:387-388](../app/api/ilova/kurs/masala/route.js). Kodda `chek.bloklandi`, lekin [lib/tezlik-cheklov.js:41](../lib/tezlik-cheklov.js) `string | null` qaytaradi.
- **Qanday buziladi:** odatiy holatda `null.bloklandi` TypeError beradi → 500. Cheklov oshganda esa satrda `.bloklandi` yo'q → cheklov umuman ishlamaydi.
- **Tuzatish:** `const xabar = tezlikOshdimi(...); if (xabar) return 429` (shu faylning 540-qatoridagi kabi).
- **Qabul qilish:** `qayta_yechish` marshrut testi: 1-chaqiruv 200, cheklovdan oshganda 429.

### K5 — Push cron sxemada yo'q maydon tufayli har kuni yiqiladi
- **Joy:** [lib/ilova-bildirishnoma.js:342](../lib/ilova-bildirishnoma.js) — `oxirgiKorilganAt`. `KursVideoKorish` modelida bunday maydon **yo'q** (bor maydon: `oxirgiHeartbeatAt`). Generatsiya qilingan `node_modules/.prisma/client/index.d.ts` da 0 ta mos kelish.
- **Qanday buziladi:** Prisma validatsiya xatosi → `Promise.all` rad etiladi → `kursObunachilarigaKreativTarqat` otiladi. [cron/ertalab:64](../app/api/cron/ertalab/route.js) xato yozadi, [cron/ilova-kechki](../app/api/cron/ilova-kechki/route.js) 500 qaytaradi.
- **Shu yerda tuzatiladi (P5 bilan birga):** [:347](../lib/ilova-bildirishnoma.js) masala faolligi `createdAt` bo'yicha emas, `updatedAt` bo'yicha qaralsin.
- **Qabul qilish:** `npx prisma validate` + jonli bazaga bitta haqiqiy so'rov (AGENTS.md §8). Chiqishni hisobotga qo'y.

### K6 — Bepul sinov pullik obunani bekor qiladi
- **Joy:** [sinov/route.js:81-99](../app/api/ilova/kurs/sinov/route.js), [lib/ilova-daraxt.js:343](../lib/ilova-daraxt.js).
- **Qanday buziladi:** admin qo'lda qo'shgan (sinovdan foydalanmagan) pullik o'quvchi "3 kunlik sinov" ni bosadi. `upsert.update` → `manba:'trial'`, `tugashAt:+3 kun`, `sinovDarsChegarasi:3`.
- **Tuzatish yo'nalishi:** maqsad kursda yoki uning ota kursida faol, muddati o'tmagan va `manba !== 'trial'` a'zolik bo'lsa → 409, hech narsa yozilmaydi. `upsert` o'rniga faqat `create`.
- **Qabul qilish:** pullik a'zolik bilan sinov chaqirilganda a'zolik o'zgarmasligini ko'rsatadigan test.

### K7 — Masala etalon yechimi jazosiz ochiladi
- **Joy:** [masala/route.js:334-382](../app/api/ilova/kurs/masala/route.js) (`yechim_och`). Baholashda ([:626-649](../app/api/ilova/kurs/masala/route.js)) `yechimKorildi` hisobga olinmaydi. `qayta_yechish` ([:417](../app/api/ilova/kurs/masala/route.js)) yechim ko'rilganini ko'rsatuvchi yozuvni o'chiradi.
- **Qanday buziladi:** 30 ta yechim ochiladi → daftarga ko'chiriladi → yuklanadi → 30 YASHIL → majburiy bosqich o'tildi.
- **Tuzatish yo'nalishi (pedagogik qaror — ustoz bilan kelishiladi, lekin jim qolmaydi):** yechimi ko'rilgan masala YASHIL hisoblanmaydi (masalan maksimal BINAFSHA bo'ladi yoki `yashilMin` ga kirmaydi). `yechimKorildi` belgisi `qayta_yechish` da o'chirilmaydi.
- **Qabul qilish:** `yechimKorildi=true` bo'lgan masala to'g'ri javobda ham `otdi` ga hissa qo'shmasligini ko'rsatadigan test.

### K8 — Formula katta-kichik harfni farqlamaydi (CO ≡ Co)
- **Joy:** [lib/ilova-masala-v1.js:115](../lib/ilova-masala-v1.js) — `formulaYokiMatnNorm` ichida `.toLowerCase()`.
- **Isbot (node orqali):**
  ```
  kalitSolishtir('CO',  {togriKalit:'Co'})  -> {mos:true, sabab:'aynan_mos'}
  kalitSolishtir('NO',  {togriKalit:'No'})  -> {mos:true}
  kalitSolishtir('CS2', {togriKalit:'Cs2'}) -> {mos:true}
  kalitSolishtir('HF',  {togriKalit:'Hf'})  -> {mos:true}
  ```
- **Tuzatish yo'nalishi:** formula yoki element belgisi bo'lsa, harf registri saqlanadi. Faqat erkin matn (so'z javoblar) kichik harfga o'tkaziladi.
- **Qabul qilish:** yuqoridagi 4 holat `mos:false`; `Fe3O4` vs `Fe₃O₄` → `mos:true`.

---

## 3. JIDDIY

### Kimyo va masala tekshirgichi (`lib/ilova-masala-v1.js`)

| ID | Joy | Muammo | Isbot / ssenariy | Qabul qilish |
|---|---|---|---|---|
| J1 | `:156-201` `kalitdanSonVaBirlik` | Sonli tahlil superscript darajani tushunmaydi (matnli normalizator `:96` tushunadi — ichki nomuvofiqlik) | `'3,01·10²²'` vs `'3.01*10^22'` → `son_farq`; `'6,0·10²³'` vs `'6.02*10^23'` → `son_farq` | ikkalasi `mos:true` |
| J2 | `:127`, `:194-199`, `:249` | Modda nomi e'tiborsiz; birlik yozilmasa ham qabul | `'56 g Cu'`≡`'56 g Fe'`; `'2'`≡`'2H2O'`; `'11.2'`≡`'11.2 L'` | birinchi ikkitasi `mos:false`; birliksiz javob siyosati aniq belgilanadi (kamida `ogohlantirish`) |
| J3 | `:74-93` `birlikNormallashtir` | `л\b`, `г\b` hech qachon mos kelmaydi (JS `\b` faqat ASCII). `mg↔g`, `mmol↔mol`, `millilitr`, `m³` yo'q | `'5 г'`, `'250 mg'` vs `'0.25 g'`, `'2 mmol'` vs `'0.002 mol'`, `'500 millilitr'` vs `'0.5 l'` → hammasi `birlik_xato` | hammasi `mos:true`. Birlik jadvali `lib/lab-birlik.js` bilan **bitta manbaga** keltirilsin (AGENTS.md §1) |
| J4 | `:319-321`, `:372`, `:963-971` | "Yechim bor" = 8 belgi + bitta `=`. KULRANG/YASHIL ni LLM qaytargan `mantiqTogri` hal qiladi, DeepSeek uni ustidan yozadi. Soatiga 30 yuklash + har masala bo'yicha rang = kalit orakuli; eng yaxshi natija saqlanadi (`:478`) | `"x = 5"` yozilsa YASHIL | yuklashlar orasida rang faqat "to'g'ri/noto'g'ri" emas, kamroq ma'lumot beradi; urinishlar soni va kutish oralig'i DB'da saqlanadi |
| J5 | `masala/route.js:22` vs `:585` | `maxDuration=60`, Haiku timeouti 75 s × 2 urinish × 3 model + Gemini zaxirasi | funksiya o'ldiriladi, tokenlar puli ketadi, 500/504 | butun vision zanjiri uchun umumiy byudjet `< maxDuration - 5s` |

### Test, video, PDF zanjiri

| ID | Joy | Muammo | Qabul qilish |
|---|---|---|---|
| J6 | `test/route.js:496-595`, `lib/ilova-kurs.js:113-121, 241` | Urinishlar cheksiz, kutish oralig'i yo'q, har urinishda `ball/foiz` qaytadi. Variant ID lari aralashtirishda ham `a..f` bo'lib qoladi, shuning uchun javobni bittadan almashtirib kalitni tiklash mumkin. `ketmaKet=false` kursda kalit 1-urinishdan keyin `tahlil` va `mashq/route.js:105` orqali ochiq | Variant ID lari urinish bo'yicha tasodifiy (server xaritasi bilan); urinishlar orasida kutish oralig'i; kalit qulfi siyosati `ketmaKet` ga bog'liq bo'lmasin |
| J7 | `qollanma/route.js:201-216` | "O'qish" = 18 soniyalik so'rovlar yig'indisi + mijoz yuborgan bet raqami. `yigilganSoniya` tranzaksiyasiz o'qib-yoziladi, parallel so'rovlar vaqtni ko'paytiradi. GET/POST da `ketmaKet` zanjiri tekshirilmaydi (video/masalada tekshiriladi) | Atomar `increment` + bitta foydalanuvchiga 1 ta aktiv sessiya; zanjir tekshiruvi video bilan bir xil |
| J8 | `IlovaVideoPleyer.jsx:435-449`, `video/route.js:297-298`, `lib/ilova-video.js:129` | Drive videoda soniya `setInterval` bilan, video o'ynayaptimi-yo'qmi qaramasdan sanaladi. Server zaxira qiymati 180 s → 40 daqiqalik dars ~77 s da "ko'rilgan" | Drive videoning davomiyligi admin tomonidan majburiy kiritiladi; yoki majburiy videolar faqat R2 dan (`currentTime` haqiqiy) |
| J9 | `holat/route.js:139,228` vs `lib/ilova-kurs-reyting.js:419,441` | Zanjir **ikki xil** ma'lumotdan hisoblanadi (UI: `not qoralama`, server: `faol`). Yopilgan test/video UI da darslarni abadiy qulflaydi. `test/ilova-kurs.test.js:460` buni satr qidirish bilan "himoyalab" qo'ygan | Bitta funksiya (`kursZanjiriniYukle` yoki uning sof yadrosi) ikkala joyda ishlatiladi; satr qidiruv testi olib tashlanadi |
| J10 | `lib/ilova-video.js:22-35` | Test qaysi darsga tegishli ekani **test nomidan regex** bilan aniqlanadi, topilmasa `tartib`. Qayta nomlash majburiy videolarni, bankni (`test/route.js:33`) va zanjir o'rnini jimgina o'zgartiradi | `KursMavzuTest.darsRaqam` ustuni (migratsiya faqat ustun qo'shadi, to'ldirish skriptda — AGENTS.md §5) |
| J11 | `admin/savol-bank/route.js:73`, `lib/ilova-kurs.js:313, 354` | Bank savoli butunlay o'chiriladi → eski urinishlar kichikroq maxraj bilan qayta baholanadi. TOP-5 turli tasodifiy to'plamlardagi xom `ball` ni solishtiradi | `faol:false` (soft delete); urinish o'z savollar nusxasini saqlaydi; reyting `foiz` bo'yicha |

### Duel, push, to'lov

| ID | Joy | Muammo | Qabul qilish |
|---|---|---|---|
| J12 | `duel/route.js:555` | `select:{id, savollar}` → `nomzod.kod` va `nomzod.birinchiUserId` = `undefined` → `duelRaqibKirdiBildir` `malumot_yoq` qaytaradi (`lib/ilova-bildirishnoma.js:555`). Navbat rejimida xabar **hech qachon** bormaydi | `select` to'ldiriladi + funksiya chaqirilganini tekshiradigan test |
| J13 | `duel/route.js:753`, `:226` | `javob` muddatni tekshirmaydi (hech kim so'rov yubormasa, kechikkan javob qabul qilinadi). `bekor` raqibni majburan g'olib qiladi → sinov akkauntlari bilan XP yig'ish | Muddatdan keyingi javob rad etiladi; taslim bo'lishda XP berilmaydi |
| J14 | `tolov/webhook/route.js:41-75` | Payme: `CheckTransaction`, `CancelTransaction`, `GetStatement` yo'q; `create_time=Date.now()`; Payme tx ID saqlanmaydi; Cancel → `allow:true` (pul qaytarilsa ham kirish qoladi); `rad_etildi` uchun `state:2` qaytaradi | Payme Merchant API spetsifikatsiyasi to'liq + idempotentlik; Payme kalitlari ulangunga qadar marshrut 503 |

### Unumdorlik, arxitektura, maxfiylik, testlar

| ID | Joy | Muammo | Qabul qilish |
|---|---|---|---|
| J15 | `holat/route.js:207`, `IlovaKursIlova.jsx:142,176-181`, `lib/ilova-kurs-reyting.js:302` | Har ochilish va oynaga qaytishda (15 soniyada bir) kursdagi **barcha o'quvchilarning barcha urinishlari** yuklanadi (`limit 500` faqat natijani kesadi) | Reyting agregatsiyasi DB'da (`groupBy`) yoki keshlangan; `holat` reytingni olmaydi |
| J16 | `IlovaDuelBolimi.jsx:135` | 1,3 soniyada so'rov. Har GET = sessiya + `kursAzolikHolati` (barcha kurslar + `_count`) + `duelVaqtniSiljit` (≥2) → bir o'yinchiga ~6–8 so'rov | Duel GET da `kursAzolikHolati` faqat ishtirokchilikni tekshiradi; so'rovlar oralig'i ≥3 s yoki SSE |
| J17 | `lib/ilova-daraxt.js:120-160` | Har API so'rovida bazaga boshlang'ich ma'lumot yoziladi. Admin kategoriyani o'chira olmaydi (60 s da qayta tug'iladi); parallel nusxalarda P2002 → 500. AGENTS.md §5 buzilgan | Skriptga ko'chiriladi, so'rov yo'lidan olib tashlanadi |
| J18 | `IlovaKursIlova.jsx:13-29` | 17 komponent statik import qilingan (1403 qatorlik pleyer, pdfjs, QR, 1227 qatorlik masala) → bitta katta bundle. Bitta komponentda 27 `useState`. Admin `IlovaKursBoshqaruvi.jsx` — 1701 qator | Og'ir ekranlar `next/dynamic`; bo'lishdan oldin va keyingi bundle hajmi **son bilan** (AGENTS.md §11.1 ruhi) |
| J19 | `masala/route.js:57-58`, `tolov/route.js:31-33` | Daftar rasmlari va to'lov cheklari (ism, karta) `access:'public'` | Yopiq saqlash + imzolangan qisqa muddatli havola |
| J20 | `test/ilova-kurs.test.js` | 73 ta `readFileSync` satr qidiruvi; masala testlarida registr, superscript, birlik yo'q; marshrut testlari yo'q. K4, K5 va J12 "12/12 yashil" bilan o'tib ketgan | Satr qidiruv "testlari" xatti-harakat testlari bilan almashtiriladi; K/J bandlarining har biri uchun regressiya testi |

---

## 4. PAST

| ID | Joy | Muammo |
|---|---|---|
| P1 | `lib/ilova-kurs.js:561` | `ketmaKetPastSoni` hisoblanib, keyin `urinishSoni` bilan almashtiriladi. "Qizil" holat ketma-ket emas, umumiy urinishlar soni bo'yicha chiqadi |
| P2 | `test/route.js:103-105` | 1-urinish 0% bo'lsa ham +20 XP → bo'sh topshirish rag'batlanadi, saytdagi `totalPoints` shishadi |
| P3 | `lib/tezlik-cheklov.js` | Cheklov xotirada, har serverless nusxada alohida. `masala:${userId}` kaliti `app/api/masala/yech/route.js:82` bilan umumiy, qoidalari esa boshqa |
| P4 | `lib/ilova-masala-v1.js:259` | Bitta 2% chegara logarifmik kattaliklarga (pH) ham qo'llanadi; muhim raqamlar e'tiborsiz; `6:8` vs `3:4` rad etiladi |
| P5 | `lib/ilova-bildirishnoma.js:347` | Masala faolligi `createdAt` bo'yicha (K5 bilan birga tuzatiladi). Ertalab 08:00 dagi "bugun kirmagan" filtri deyarli hammani qamraydi |
| P6 | `duel/route.js:38` | `kod @unique` barcha duellar bo'yicha abadiy; 9000 duelda 4 xonali kodlar tugaydi |
| P7 | `push/route.js:22-32` | Endpoint sifatida istalgan `https` host qabul qilinadi → server ixtiyoriy hostga POST yuboradi (SSRF xavfi); `sinov` amalida so'rov cheklovi yo'q |
| P8 | `auth/route.js:322-351` | QR orqali hisobni egallash: o'quvchini aldab hujumchining 6 xonali kodini kiritishga undasa, hujumchining kompyuteri o'quvchi hisobiga kiradi. Tasdiqlashda qurilma/joylashuv ko'rsatilsin |
| P9 | `IlovaKursIlova.jsx:86-93` | `holat` keshi foydalanuvchi bo'yicha ajratilmagan → umumiy qurilmada oldingi o'quvchining paneli ko'rinadi |
| P10 | `IlovaSuvBelgisi.jsx:49-86`, `qollanma/route.js:84-92` | PrintScreen va kontekst menyusini bloklash faqat ko'rinish uchun; `stream=1` baribir to'liq PDF baytlarini beradi |
| P11 | `lib/ilova-masala-v1.js:716` | Gemini kaliti URL query ichida (loglarga tushadi) — `x-goog-api-key` sarlavhasiga o'tkazilsin |

---

## 5. Isbot skripti (K8, J1–J3)

Tuzatishdan oldin ishga tushir: natija quyidagidek bo'lishi kerak. Tuzatishdan
keyin K8 va J2 dagi qatorlar `false`, J1 va J3 dagilar `true` bo'lishi shart.

```js
// node isbot.mjs
import { kalitSolishtir } from './lib/ilova-masala-v1.js'
const t = (oq, k) => console.log(oq, '|', k, '=>', kalitSolishtir(oq, { togriKalit: k }).mos)
t('CO', 'Co')               // hozir true  -> kerak false (K8)
t('56 g Cu', '56 g Fe')     // hozir true  -> kerak false (J2)
t('2', '2H2O')              // hozir true  -> kerak false (J2)
t('3,01·10²²', '3.01*10^22')// hozir false -> kerak true  (J1)
t('5 г', '5 g')             // hozir false -> kerak true  (J3)
t('2 mmol', '0.002 mol')    // hozir false -> kerak true  (J3)
```

---

## 6. Tekshirilmagan qismlar (keyingi auditda)

Ichi to'liq o'qilmagan: `IlovaMaskot`, `IlovaKirishAnimatsiya`, `IlovaAudioBolimi`,
`IlovaReklamaSahifa`, `IlovaAuthEkrani` (UI), admin JSX'larining ichki mantig'i,
`admin/masala` va `admin/video` marshrutlarining tanasi. Admin API'larida
`checkAdminAuth` har bir handlerda borligi sanab tekshirilgan (10/10).

Bu "u yerda xato yo'q" degani EMAS. Tuzatish paytida o'sha fayllarga tegsang,
ularni ham shu ko'z bilan o'qiysan.
