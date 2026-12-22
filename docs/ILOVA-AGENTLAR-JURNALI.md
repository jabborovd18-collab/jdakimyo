# JDA Kimyo — agentlar ish jurnali

[Asosiy reja va qabul mezonlari](ILOVA-KOCHISH-REJASI.md) · Vaqt Toshkent bo‘yicha. Birinchi qayd 15.12.2026.

## Joriy holat

Jadvalni koordinator yangilaydi. Har agent quyida o‘z qaydini qo‘shadi. Rolga aniq ijrochi tayinlanganda agent nomi yoki sessiya belgisini yozing.

| ID | Ish | Ijrochi | Holat | Keyingi qadam |
|---|---|---|---|---|
| K00 | Boshlang‘ich holat | Codex | Qisman tekshirildi | Toza nusxa, qurilmalar va ishlaydigan qaytish versiyasini qayd etish |
| K01 | Bepul katalog | Tayinlanmagan | Kutilmoqda | Sinov kontentini egasi bilan tanlash |
| K02 | Yangi qobiq | Tayinlanmagan | Kutilmoqda | K00 qabuli |
| K03 | Bo‘limlar va audio | Tayinlanmagan | Kutilmoqda | K01, K02 qabuli |
| K04 | Kirish va havolalar | Tayinlanmagan | Kutilmoqda | K02 qabuli |
| K05 | PWA yangilanishi | Tayinlanmagan | Kutilmoqda | K03, K04 qabuli |
| K06 | Mustaqil sinov | Tayinlanmagan | Kutilmoqda | K01–K05 qabuli |
| K07 | Tarqatish | Tayinlanmagan | Ruxsat yo‘q | K06 va loyiha egasining qarori |

## Ishlash qoidasi

1. Ish boshida reja va oxirgi qaydlarni o‘qing. `git status -sb` va `git rev-parse --short HEAD` bilan bazani solishtiring. Boshqa agent ishlayotgan faylga yozishdan oldin vazifani kelishing.
2. Boshlaganda ID, agent, shox, fayllar va maqsadni yozing. To‘siq chiqsa kutayotgan qarorni darhol qo‘shing. Dizaynga ta’sir qiluvchi API, maydon yoki matn o‘zgarishini koordinatorga oldindan bildiring.
3. Ish tugaganda natija va dalilni yozing. Bir vaqtda ishlaganda faqat o‘z yangi qaydingizni fayl oxiriga qo‘shing. Boshqa shoxdagi qaydlar integratsiyada saqlansin. Eski yozuvlarni o‘chirmang. Tuzatishga yangi qayd oching.
4. Agent «Tekshiruvga tayyor» deb topshiradi. Tekshiruvchi shu versiyani mustaqil sinab «Qabul qilindi» yoki «Qaytarildi» deb yozadi. Sinab bo‘lmagan narsa «Sinalmadi» bo‘lib qoladi. Qabul deploy ruxsati bermaydi.
5. Dalilda repoga nisbiy yo‘l yoki jamoaga ochiq artefakt manzilini bering. Token, parol, haqiqiy QR, o‘quvchi ismi, shaxsiy surat va maxfiy loglarni kiritmang.

## Nusxa olib to‘ldiriladigan shakl

```md
### K__ · sana va vaqt · agent · boshlash / to‘siq / topshirish / qayta topshirish
- Holat, maqsad va bog‘liq ID
- Git shoxi, boshlang‘ich HEAD, yakuniy commit yoki saqlanmagan farqlar
- Olingan fayllar va o‘zgargan fayllar
- Avvalgi holat → hozirgi natija
- UI, API, baza, kesh va boshqa agentlarga ta’sir
- Tekshiruv muhiti, buyruq yoki qadamlar, kutilgan va haqiqiy natija
- O‘tdi / xato / sinalmadi soni va dalil manzili
- Qolgan xavf, kimdan qanday qaror kerak, keyingi qadam
- Orqaga qaytish usuli

### K__ · sana va vaqt · tekshiruvchi · qabul / qaytarish
- Tekshirilgan versiya va qayd
- Mustaqil qayta sinov, natija va dalil
- Qaror, sabab, qayta topshirish sharti va mas’ul
```

## Qaydlar

### K00 · 15.12.2026 · Codex · dastlabki ko‘rik

- Mahalliy main, HEAD 711a2f0. Git mahalliy origin/main ko‘rsatkichidan bir commit oldinda. Ish papkasida commitga kirmagan fayllar mavjud. Masofadagi nusxa yangidan tekshirilmadi.
- app/ilova ostida kurs bor. Manifest start_url va scope qiymatlari /ilova/kurs. Worker ro‘yxati, push va Telegram qaytish manzillari ham eski yo‘lga bog‘langan. Dalil asosiy rejaning 4-bo‘limida.
- Shu kunning avvalgi auditida mahalliy ish nusxasida 99/99 test o‘tgan. Ulangan bazada 45 faol test kursga tegishli, 34 faol audiobobdan 0 tasi bepul edi. Bu tarixiy o‘lchov. Ko‘chishdan keyin qayta sinov kerak.
- Faqat ikki hujjat tayyorlandi. Ilova kodi, baza, Git tarixi va deploy o‘zgarmadi. Eski o‘rnatma, qurilma sinovlari, toza build va ortga qaytish sinovi bajarilmadi. K00 hali qabul qilinmagan.

<!-- Yangi qaydlarni pastga qo‘shing. -->

### K00 (backend) + K01 · 15.12.2026 18:27 · Antigravity (Backend Core) · boshlash

- **Holat va maqsad:** Boshlandi. `K00` ning backend qismi va `K01` bosqichi: mavjud backend arxitekturasini audit qilish, `/ilova/kurs` ga bog‘langan barcha server manzillarini ro‘yxatga olish, `/ilova` ga ko‘chishdagi backend muammolarini aniqlash, bepul testlar/duel/reyting/audio server tayyorligini tekshirish, Telegram/QR/sessiya/akkaunt ko‘chish rejasini tuzish, 1000+ foydalanuvchi uchun unumdorlik nuqsonlarini aniqlash, aniqlangan backend xatolarini tuzatib testlar bilan isbotlash.
- **Bog‘liq ID:** `K00`, `K01`.
- **Git shoxi va baza:** Mahalliy `main` (`main...origin/main [ahead 1]`), boshlang‘ich `HEAD`: `711a2f0`. Ish papkasida oldingi sessiyalardan qolgan commit qilinmagan o‘zgarishlar va yangi fayllar mavjud.
- **Olingan fayllar (faqat backend doirasi):** `app/api/ilova/kurs/**`, `app/api/admin/ilova-kurs/**`, `app/api/telegram/webhook/route.js`, `lib/ilova-*.js`, `lib/api-auth.js`, `prisma/schema.prisma`, `next.config.mjs`, `test/ilova-kurs*.test.js`, shuningdek hujjat sifatida `docs/ILOVA-AGENTLAR-JURNALI.md` (va zaruratga ko‘ra backend audit hujjati `docs/` ichida).
- **Chegaralar:** API manzillari ko‘chirilmaydi; frontend va dizayn fayllariga tegilmaydi; kurslar ochilmaydi; mavjud testlar bepulga aylantirilmaydi; bazadagi haqiqiy ma’lumotlar o‘zgartirilmaydi; o‘zboshimchalik bilan yangi funksiya qo‘shilmaydi; deploy qilinmaydi.
- **Boshqa agentlarga ta’sir:** Hozircha kod o‘zgartirilmadi; faqat o‘qish va tahlil boshlandi. API javob shaklini o‘zgartirish kerak bo‘lsa, oldindan qayd etiladi.

### K00 (backend) + K01 · 15.12.2026 18:55 · Antigravity (Backend Core) · topshirish (K00 backend) / to‘siq (K01 kontent)

- **Holat, maqsad va bog‘liq ID:**
  - `K00 (backend qismi)`: **Tekshiruvga tayyor** (`Codex` mustaqil auditi uchun). Barcha 17 o‘quvchi API, 12 admin API, 3 cron dispetcher, `lib/ilova-*.js`, `lib/qr-skaner.js`, `app/api/telegram/webhook/route.js` va `prisma/schema.prisma` to‘liq audit qilindi; `/ilova/kurs` bog‘lanishlari, `/ilova` ga ko‘chish muammolari, Telegram/QR/sessiya moslashish rejasi va 1000+ unumdorlik tahlili tuzildi.
  - `K01 (backend kodi + real katalog)`: **Kod tekshiruvga tayyor, lekin K01 kontent bo‘yicha to‘siqda** — ulangan Neon bazada hozir 0 ta `sinf`, 0 ta `abituriyent` testi, 0 ta bepul duel guruhi va 0 ta `bepul=true` audiobob bor (`45/45` faol test `testTuri='kurs'`, `34/34` faol audiobob `bepul=false`). Chegara bo‘yicha mavjud testlar bepulga aylantirilmadi va baza o‘zgartirilmadi.
- **Git shoxi, boshlang‘ich HEAD, yakuniy commit yoki saqlanmagan farqlar:** Mahalliy `main` (`main...origin/main [ahead 1]`), boshlang‘ich `HEAD`: `711a2f0`. Yangi commit yaratilmadi (saqlanmagan farqlar ish papkasida).
- **Olingan va o‘zgargan fayllar (faqat backend/test/hujjat):**
  - `app/api/admin/ilova-kurs/tahlil/route.js`
  - `app/api/admin/ilova-kurs/route.js`
  - `app/api/cron/ertalab/route.js`
  - `app/api/cron/yangi-kun/route.js`
  - `app/api/cron/ilova-kechki/route.js`
  - `app/api/ilova/kurs/duel/route.js`
  - `app/api/ilova/kurs/test/route.js`
  - `app/api/ilova/kurs/reyting/route.js`
  - `app/api/ilova/kurs/mashq/route.js`
  - `app/api/ilova/kurs/savol-shikoyati/route.js`
  - `lib/ilova-bepul.js`
  - `lib/ilova-kurs-reyting.js`
  - `test/ilova-kurs-bepul-bosqich.test.js`
  - `docs/K00-K01-BACKEND-AUDIT.md` (yangi hisobot)
  - `docs/ILOVA-AGENTLAR-JURNALI.md` (ushbu qaydlar)
  - Frontend, dizayn, `public/`, `prisma/schema.prisma`, API URL manzillari va real baza yozuvlariga tegilmadi.
- **Avvalgi holat → hozirgi natija:**
  1. `app/api/admin/ilova-kurs/tahlil/route.js`: real Prisma sxemasida mavjud bo‘lmagan `lastActiveDate`, `birinchiDuellar`, `ikkinchiDuellar` sabab har real so‘rovda `500 PrismaClientValidationError` berar va duel soni yo‘q bo‘lganda `0` qaytarar edi → real sxema maydonlariga (`lastActive`, `duellarBirinchi`, `duellarIkkinchi`) o‘tkazildi, ma’lumot yo‘qligida `duelSoni: null` qaytariladi (real Neon bazada o‘qib isbotlandi).
  2. `lib/ilova-kurs-reyting.js` + `cron/{ertalab,yangi-kun,ilova-kechki}`: 1-bosqichda cron bepul testlarga tasdiqsiz 24s TOP-5 XP berishi va eski obunachilarga yopiq pullik kurs eslatmalari yuborishi mumkin edi → `top5MukofotlarniHisobla` da `test: { testTuri: 'kurs' }` filtri va uchala cronda `ilovaFaqatBepulBosqichmi()` to‘sig‘i qo‘shildi.
  3. `app/api/ilova/kurs/duel/route.js` + `lib/ilova-bepul.js`: har 2s polling (`GET ?id=`), `POST javob` va `POST bekor` barcha testlar JSON’ini + savol bankini + N+1 `kurs` + `FOR UPDATE` tranzaksiyasini yuklar, jang paytida test yopilsa faol duel `403` bilan qotib qolar edi → `bepulDuelKursimi(kurs)` orqali katalogsiz tekshiruv, `duelVaqtniSiljit` muddat tugamaganida 1 ta o‘qish bilan fast-path, `bepulDuelGuruhlariniYukle` da bitta `kurs.findMany` batching qo‘shildi.
  4. `test/route.js`, `mashq/route.js`, `savol-shikoyati/route.js`, `admin/ilova-kurs/route.js`: `darsRaqam: 0` va `tartib > 0` bo‘lgan bepul testlar `KursSavolBank` dan `darsRaqam = tartib` ni o‘qib yuborar edi → `Number.isInteger(darsRaqam)` bilan yagona `darsRaqam = 0` qoidasiga keltirildi; `mashq` va `kursTestReytinginiOl` dagi ortiqcha JSON/jadval yuklanishi qisqartirildi.
- **UI, API, baza, kesh va boshqa agentlarga ta’sir:** API yo‘llari va JSON javob shartnomasi buzilmadi (faqat `tahlil` 500 xatosi tuzatildi va `duelSoni` yetishmaganda `null` qaytaradi); baza sxemasi, haqiqiy baza yozuvlari, kesh nomlari va frontend o‘zgarmadi.
- **Tekshiruv muhiti, buyruqlar va natijalar (mahalliy Windows, Node v24.15.0, ulangan Neon PostgreSQL — faqat o‘qish):**
  - `node --test test/ilova-kurs*.test.js` → **100/100 o‘tdi** (12 suite, 0 xato, 22.7s).
  - `npx --no-install eslint --rule "no-undef: error" <13 ta o‘zgargan JS fayl>` → **0 xato, 0 ogohlantirish** (exit code 0).
  - Real Neon DB (faqat o‘qish): eski `tahlil` select’i `PrismaClientValidationError` bilan qulashi isbotlandi; tuzatilgan `tahlil`, `top5` va `reyting` Prisma so‘rovlari `REAL_DB_VERIFY_OK` qaytardi; katalog tekshiruvi: `225` user, `45` faol `kurs` test (`0` `sinf`, `0` `abituriyent`), `34` faol `bepul=false` audiobob (`136` ovoz), `1` faol obuna.
- **O‘tdi / xato / sinalmadi soni va dalil manzili:**
  - **O‘tdi:** 100 ta unit/integratsiya testi + 13 ta fayl ESLint (`no-undef`) + 4 ta real Neon DB read-only schema tekshiruvi.
  - **Xato:** 0.
  - **Sinalmadi:** jonli Next.js HTTP/brauzer/mobil qurilma E2E, toza nusxada `npm run build` (K06), real bepul test/duel/audio ma’lumotlari bilan DB E2E (bazada 0 ta bepul kontent borligi sababli).
  - **Dalil manzili:** `docs/K00-K01-BACKEND-AUDIT.md`, `test/ilova-kurs-bepul-bosqich.test.js`.
- **Qolgan xavf, kimdan qanday qaror kerak, keyingi qadam:**
  - **Loyiha/kontent egasidan (K01 to‘sig‘i):** sinov bazasi yoki ishchi bazada tasdiqlangan `sinf` va `abituriyent` testlarini (har duel guruhi uchun >= 5 yaroqli savol) yaratish hamda qaysi `KursAudio` boblarida `bepul = true` yoqilishini tasdiqlash.
  - **Koordinator / Codex:** ushbu K00 (backend) + K01 kod qismini mustaqil audit qilish; K02/K04 oldidan `K00` qabulini yakunlash; 1000+ foydalanuvchi uchun qolgan xavflar (`holat` ichida `yettiKategoriyaTaminla()`, `auth GET` 120/min IP limiti, `IlovaKirishKod` tozalash) bo‘yicha keyingi paketda qaror qabul qilish.
- **Orqaga qaytish usuli:** Faqat saqlanmagan backend fayl o‘zgarishlari bo‘lgani uchun har bir faylni `git checkout -- <fayl>` (yoki oldingi ish nusxasiga qaytish) orqali 1 qadamda tiklash mumkin; bazaga hech qanday o‘zgartirish kiritilmagan; 1-bosqich cheklovini o‘chirish kerak bo‘lsa `ILOVA_BEPUL_BOSQICH=false` muhit o‘zgaruvchisi mavjud.

### K00 · Codex · reklama uchun frontend ko‘rigi boshlandi
- Mahalliy main 711a2f0. Test kartalari, audio pleyer, asosiy ekran va duelning ikkita oynasi. Faqat vizual o‘zgarishlar. Android Chrome emulyatsiyasi, namuna kontent. API va backend boshqa agentda.

### K00 (backend) + K01 · 15.12.2026 19:10 · Antigravity (Backend Core) · boshlash (2-bosqich tuzatishlar)

- **Holat va maqsad:** Qolgan backend xatolari va 1000+ foydalanuvchi unumdorlik nuqsonlarini tuzatish: `holat` dagi cold-start DB yozuvlari (`yettiKategoriyaTaminla`) va ortiqcha pullik tarix o‘qishlarini kamaytirish, `auth GET` dagi maktab NAT IP polling cheklovini (`120/min`) token+IP bo‘yicha moslash, `audio POST` da ko‘p nusxali serverless poygasini shartli `updateMany` bilan yopish, `cron/yangi-kun` ga muddati o‘tgan `IlovaKirishKod` tozalashini qo‘shish, 1-bosqichda `duelRaqibKirdiBildir` paritetini ta’minlash hamda qolgan admin API larni Prisma sxema mosligi bo‘yicha tekshirish.
- **Bog‘liq ID:** `K00`, `K01`.
- **Git shoxi va baza:** Mahalliy `main`, `HEAD`: `711a2f0`.
- **Olingan fayllar (faqat backend/test/hujjat):** `app/api/ilova/kurs/{holat,auth,audio,duel}/route.js`, `app/api/cron/yangi-kun/route.js`, `app/api/admin/ilova-kurs/**`, `test/ilova-kurs-bepul-bosqich.test.js`, `docs/K00-K01-BACKEND-AUDIT.md`, `docs/ILOVA-AGENTLAR-JURNALI.md`.
- **Chegaralar:** Frontend/dizayn fayllariga tegilmaydi (`Codex` frontend ko‘rigiga aralashilmaydi); API URLlar ko‘chirilmaydi; kurslar ochilmaydi; real baza yozuvlari o‘zgartirilmaydi; deploy qilinmaydi.

### K00 · Codex · reklama ko‘rigi yakuni
- IlovaBepul.module.css, IlovaAudioShishasi.module.css, IlovaTestlarBolimi.jsx, IlovaDuelBolimi.jsx, IlovaDuelJangEkrani.jsx. Asosiy ekran, muqova, takroriy mavzu, duel sarlavhasi va hisob ko‘rinishi yangilandi. Serverga tegilmadi.
- Android Chrome 390×844 emulyatsiyasi. JDA-Skrinshotlar/Kadrlar.png, 12 kadr, ikkita format. Mahalliy namuna, jonli akkaunt va real o‘rnatish sinalmadi. Jonli mobil bosh sahifada o‘rnatish kartasi ko‘rinmadi.
- ESLint no-undef 0. Dastlab 100/100. So‘nggi tekshiruv 99/100. Backend mas’uliga K01 uchun qayd — test/ilova-kurs-tolov-sinov-audit.test.js:1790, B4 audio POST 24 s javobida p24.tinglash yo‘q. Alohida qayta ishga tushirilganda ham takrorlandi. HTTP holati va test maketini tekshiring. Jonli audio xatosi tasdiqlanmagan. Deploy yo‘q.

### K00 (backend) + K01 · 15.12.2026 19:18 · Antigravity (Backend Core) · qayta topshirish (2-bosqich tuzatishlar + Codex B4 qaydi yopildi)

- **Holat, maqsad va bog‘liq ID:**
  - `K00 (backend)` + `K01 (backend kodi)`: **Tekshiruvga tayyor** (`101/101` test o‘tdi; `Codex` qayd etgan `B4` audio maketi ziddiyati tuzatildi).
  - `K01 (real kontent)`: **To‘siq saqlanmoqda** — ulangan Neon bazada hali ham `0` ta bepul test va `0` ta `bepul=true` audiobob bor; kontent egasining tasdig‘isiz baza o‘zgartirilmadi.
- **Git shoxi, boshlang‘ich HEAD, saqlanmagan farqlar:** Mahalliy `main`, `HEAD`: `711a2f0`. Yangi commit yo‘q.
- **2-bosqichda o‘zgargan fayllar (faqat backend/test/hujjat):**
  - `app/api/ilova/kurs/holat/route.js`
  - `app/api/ilova/kurs/auth/route.js`
  - `app/api/ilova/kurs/audio/route.js`
  - `app/api/ilova/kurs/duel/route.js`
  - `app/api/cron/yangi-kun/route.js`
  - `test/ilova-kurs-bepul-bosqich.test.js`
  - `docs/K00-K01-BACKEND-AUDIT.md`
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
  - Frontend/dizayn fayllariga tegilmadi.
- **Avvalgi holat → hozirgi natija:**
  1. `app/api/ilova/kurs/holat/route.js`: 1-bosqichda har cold-startda `yettiKategoriyaTaminla()` DB yozuvi qilinishi olib tashlandi (faqat `audioRootNode` yo‘q bo‘lganda zaxira sifatida ishlaydi); `kursMavzuUrinish`, `ilovaSavolBelgi` va `kursAudioTinglash` faqat ochiq bepul ID lar kesimida so‘raladi (bo‘sh katalogda 0 ta ortiqcha so‘rov).
  2. `app/api/ilova/kurs/auth/route.js`: `GET` pollingda `120/min` IP limiti o‘rniga avval token bo‘yicha `60/min`, keyin maktab NAT IP uchun `1200/min` chegara qo‘yildi (bitta maktab Wi-Fi dan 30+ o‘quvchi `429` olmaydi).
  3. `app/api/ilova/kurs/audio/route.js` (va `Codex` `B4` qaydi yechimi): ko‘p nusxali Vercel poygasini yopish uchun `oxirgiTinglanganAt <= yangiVaqt` shartli `updateMany` qo‘shildi. Dastlabki tahrirda `prisma.kursAudioTinglash?.updateMany` ga to‘g‘ridan-to‘g‘ri murojaat `test/helpers/mocks/prisma.mjs` Proxy’sida (`updateMany` maketda yo‘q paytda) xato tashlab `B4` da `500` bergani aniqlandi → `ixtiyoriyMetodOl(prisma.kursAudioTinglash, 'updateMany')` himoyasi qo‘shilib, real Prisma ham, qisman maketli `B4` testi ham to‘liq yashilga o‘tdi.
  4. `app/api/cron/yangi-kun/route.js`: muddati 24 soatdan ko‘p o‘tgan `IlovaKirishKod` yozuvlarini tungi tozalash qo‘shildi (real Neon bazada faqat o‘qish bilan `51` ta eskirgan yozuv borligi tasdiqlandi; baza o‘zgartirilmadi).
  5. `app/api/ilova/kurs/duel/route.js`: 1-bosqichda `duelRaqibKirdiBildir` chaqiruvi o‘chirildi (eski obunachi/admin va bepul o‘quvchi o‘rtasida 1-bosqich bildirishnoma pariteti + ortiqcha DB so‘rovi yo‘qotildi).
- **Tekshiruv natijalari (mahalliy Windows, Node v24.15.0, Neon DB — faqat o‘qish):**
  - `node --test test/ilova-kurs*.test.js` → **101/101 o‘tdi** (12 suite, 0 xato, jumladan `B4` va yangi 2-bosqich regressiya testlari).
  - `npx --no-install eslint --rule "no-undef: error" <16 ta o‘zgargan JS fayl>` → **0 xato, 0 ogohlantirish**.
  - Real Neon DB (faqat o‘qish): `ROUND2_DB_VERIFY_OK: {"expiredKirishKodOver24h":51,"audioTinglashCount":3,"duelKursSample":0}`.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 101 ta avtomatik test + 16 ta fayl ESLint (`no-undef`) + real Neon DB read-only filtr tekshiruvlari.
  - **Xato:** 0.
  - **Sinalmadi:** jonli server/brauzer/real telefon E2E, toza nusxada `npm run build` (`K06`), real bepul kontentli DB E2E (bazada 0 ta bepul kontent bor).
  - **Dalil manzili:** `docs/K00-K01-BACKEND-AUDIT.md`, `test/ilova-kurs-bepul-bosqich.test.js`.
- **Keyingi qadam va orqaga qaytish:** `Codex` mustaqil auditi (`101/101` ni qayta tasdiqlash) va loyiha egasidan K01 bepul kontenti bo‘yicha tasdiq. Orqaga qaytish: saqlanmagan o‘zgarishlarni fayl bo‘yicha `git checkout -- <fayl>` bilan bekor qilish; baza o‘zgartirilmagan; deploy yo‘q.

### K00 / K01 · Codex · mustaqil ko‘rik va dizayn boshlandi
- main 711a2f0. 101/101 mahalliy sinov, B4 qayta o‘tdi. Bo‘sh va qisman to‘ldirilgan katalogdagi boshi berk tugmalarni tekshirish. IlovaBoshSahifa.jsx, IlovaBepul.module.css, IlovaKursIlova.jsx, IlovaTestlarBolimi.jsx, IlovaDuelBolimi.jsx. API va ishchi keshga tegilmaydi.

### K00 / K01 · 15.12.2026 · Codex · backend tekshiruvi va UI natijasi
- main 711a2f0 va mahalliy o‘zgarishlar. Agentning ikkinchi qaydidagi 101/101 tasdiqlandi (node --test test/ilova-kurs*.test.js, 12 to‘plam, 0 o‘tkazib yuborilgan). B4 o‘tdi. ESLint no-undef tekshiruvdan o‘tdi. Serverdagi ID filtrlari, Telegram so‘rovlari chegarasi, eski kirish kodlari tozalash sharti, bepul dueldagi xabar cheklovi va mavjud audio progressini shartli saqlash kodda bor.
- K01 qisman. app/api/ilova/kurs/audio/route.js 369–425. Oldingi yozuv bo‘lmasa ikki server ham upsert yo‘liga tushishi mumkin. update ichida vaqt sharti yo‘q. Yangi test 1509-qator atrofida faqat mavjud yozuv uchun count=0 ni tekshiradi. Backendga topshiriq — ikki mustaqil nusxa old=null deb o‘qiganda 24 soniyadan keyin kechikkan 21 soniya kelishini sinang. Yakuniy holat 24 soniya bo‘lsin. Jonli bazada takrorlanishi tasdiqlanmagan.
- 1000+ foydalanuvchi haqidagi raqamlar yuklama testi bilan tasdiqlanmagan. Bazadagi bepul kontent tasdig‘i, Telegram va ikki real qurilma sinovi qolgan. K00/K01 to‘liq yopilmadi.
- Dizayn. Katalog bo‘sh bo‘lsa yangilash, faqat audio bo‘lsa tinglash, faqat abituriyent testi bo‘lsa to‘g‘ri turga kirish. Bo‘sh dueldan mavjud bo‘lmagan testga yo‘l olib tashlandi. 320, 390×844 va 1440×844 brauzer sinovida gorizontal chiqish 0 px. Namuna ma’lumotlar. Yangilash so‘rovi, testdan asosiyga qaytish va pleyerga kirish tekshirildi. Dalil — Codex ish papkasidagi outputs/JDA-Audit/tekshir. Yakuniy 101/101, frontend ESLint 0. API, baza, deploy o‘zgarmadi. Qaytarishda faqat ushbu qaydda tilga olingan dizayn o‘zgarishlarini alohida bekor qiling.

### K01 · 15.12.2026 · Antigravity (Backend Core) · boshlash (`audio/route.js` `old = null` poygasi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Vazifa (`Codex` qaydi asosida):** `app/api/ilova/kurs/audio/route.js` (369–425-qatorlar) da birinchi saqlashda ikki mustaqil server nusxasi `old = null` deb o‘qiganda `upsert` orqali kechikkan `21s` so‘rov yangiroq `24s` yozuvni ustidan yozib yuborish xavfini yopish va buni ikki mustaqil nusxa testi bilan isbotlash (`yakuniy holat = 24s`, kechikkan so‘rovga `eskirganSorov: true`).
- **Tegiladigan fayllar:** faqat `app/api/ilova/kurs/audio/route.js`, `test/ilova-kurs-bepul-bosqich.test.js`, `docs/K00-K01-BACKEND-AUDIT.md`, `docs/ILOVA-AGENTLAR-JURNALI.md`. Frontend, API manzillari, baza va deployga tegilmaydi.

### K01 · 15.12.2026 · Antigravity (Backend Core) · qayta topshirish (`audio/route.js` `old = null` poygasi yopildi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `app/api/ilova/kurs/audio/route.js` (349–476-qatorlar)
  - `test/ilova-kurs-bepul-bosqich.test.js` (1578–1732-qatorlar)
  - `docs/K00-K01-BACKEND-AUDIT.md` (6-bo‘lim eslatma va 6.1 #6)
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
  - Frontend, API manzillari, baza ma’lumotlari va deployga tegilmadi.
- **Avvalgi holat → hozirgi natija:**
  1. `app/api/ilova/kurs/audio/route.js`: `old === null` holatda to‘g‘ridan-to‘g‘ri shartsiz `upsert` ga tushish olib tashlandi (real Prismada `ixtiyoriyMetodOl(prisma.kursAudioTinglash, 'create')` mavjud bo‘lganda). Endi avval `create` bajariladi; boshqa serverless nusxa birinchi bo‘lib yozib qo‘yib `P2002` (noyob `@@unique([audioId, userId])` ziddiyati) chiqqanda, joriy yozuv qayta `findUnique` bilan o‘qiladi va yagona `mavjudYozuvniYangila()` orqali vaqt (`hodisaSana < eskiVaqtMs` / `avtoHeartbeat`) hamda `oxirgiTinglanganAt <= yangiVaqt` shartli `updateMany` tekshiruvidan o‘tadi. Qisman maketli testlar (`B4`) uchun `create`/`updateMany` yo‘q bo‘lganda `upsert` zaxirasi saqlangan.
  2. `test/ilova-kurs-bepul-bosqich.test.js`: ikki alohida modul nusxasi (`audio/route.js?nusxa=a` va `?nusxa=b`, mustaqil `audioSyncNavbatMap` bilan) orqali `old = null` poygasi sinovdan o‘tkazildi:
     - 1-holat: ikkala nusxa `old = null` o‘qiydi; `24s` (`t0 + 4000`) birinchi `create` qiladi, kechikkan `21s` (`t0 + 1000`) `P2002` ga urilib qayta o‘qiydi → `upsert` 0 marta chaqiriladi, `21s` javobi `eskirganSorov: true`, `tinglash.oxirgiSoniya === 24`, `yangiTinglandi === false`, bazadagi yakuniy holat `24s` saqlanadi.
     - 2-holat (teskari tartib): `21s` birinchi `create` qiladi, yangiroq `24s` `P2002` dan keyin shartli `updateMany` orqali bazani `24s` ga yangilaydi.
  3. `docs/K00-K01-BACKEND-AUDIT.md`: 6-bo‘limdagi 1000+ tahlil jonli yuklama testi emas, arxitektura tahlili ekani ochiq qayd etildi.
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js` → **102/102 o‘tdi** (12 to‘plam, 0 xato, 0 o‘tkazib yuborilgan, jumladan `B4` va yangi `old = null` poyga testi).
  - `npx --no-install eslint --rule "no-undef: error" app/api/ilova/kurs/audio/route.js test/ilova-kurs-bepul-bosqich.test.js` → **0 xato, 0 ogohlantirish**.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 102/102 avtomatik backend testlari + ESLint (`no-undef`).
  - **Xato:** 0.
  - **Sinalmadi:** jonli PostgreSQL/Neon bazada haqiqiy `P2002` yozish sinovi (baza yozuvlari o‘zgartirilmasligi sharti sababli), 1000+ yuklama testi (load test), bazada tasdiqlangan bepul kontent bilan E2E, Telegram va ikki real qurilma sinovi.
- **Dalil manzili:** `app/api/ilova/kurs/audio/route.js`, `test/ilova-kurs-bepul-bosqich.test.js`, `docs/K00-K01-BACKEND-AUDIT.md`.
- **Keyingi qadam va orqaga qaytish:** `Codex` mustaqil auditi (`102/102` va `old = null` poygasi bo‘yicha); K01 ni to‘liq yopish uchun loyiha egasining real DB bepul kontent tasdig‘i hamda keyingi bosqichda jonli yuklama/real qurilma sinovlari qolgan. Orqaga qaytish: faqat yuqoridagi backend fayllarini `git checkout -- <fayl>` bilan bekor qilish; baza o‘zgartirilmagan; deploy yo‘q.

### K01 · 15.12.2026 · Antigravity (Backend Core) · boshlash (chuqur backend auditi — 7 ta qo‘shimcha tuzatish)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Vazifa (mustaqil chuqur auditda aniqlangan 7 ta xato):**
  1. `app/api/ilova/kurs/duel/route.js`: `POST qoshilish` da 10 daqiqalik `kutmoqda` muddatini tekshirish va qo‘shilgach o‘quvchining o‘z ochiq `kutmoqda` xonasini yopish.
  2. `app/api/ilova/kurs/mashq/route.js`: `POST belgila` da `delete` → `deleteMany`/`P2025` himoyasi (ikki marta bosishda `500` chiqmasin) va 1-bosqich `GET` da belgilarni bepul testlar kesimida olish.
  3. `app/api/ilova/kurs/savol-shikoyati/route.js`: qayta urinishda dublikat shikoyat yozilmasligi uchun atomar qulf (`User FOR UPDATE`) hamda `kursSavolBank` zaxira qidiruvini `darsRaqam`/`urinishdaBormi` bilan chegaralash.
  4. `app/api/ilova/kurs/tolov/webhook/route.js`: 1-bosqichda (`ilovaFaqatBepulBosqichmi()`) webhook orqali pullik a’zolik ochilishini to‘sish.
  5. `app/api/ilova/kurs/auth/route.js` + `lib/ip-cheklov.js`: `ilova_email` va `royxat` kvotasini faqat validatsiyadan o‘tgan/yaratilgan so‘rovlarda sanash hamda maktab NAT uchun `ilova_tg`/`ilova_email` limitlarini moslash.
  6. `app/api/ilova/kurs/holat/route.js`: ko‘p diktorli audioda `jamiSoniya` va `foiz` ni `ovozlar` davomiyligi bilan moslash.
  7. `app/api/admin/ilova-kurs/tahlil/route.js`: ro‘yxat so‘rovida `duellarBirinchi`/`duellarIkkinchi` oxirgi sanasini qo‘shib, jadval va kartochkadagi `oxirgiFaollikAt` ni bir xil qilish.
- **Chegaralar:** Frontend, API manzillari, real baza ma’lumotlari va deployga tegilmaydi.

### K01 · 15.12.2026 · Antigravity (Backend Core) · qayta topshirish (7 ta qo‘shimcha backend tuzatishi, 103/103)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0, Neon DB — faqat o‘qish).
- **Tegilgan fayllar:**
  - `app/api/ilova/kurs/duel/route.js`
  - `app/api/ilova/kurs/mashq/route.js`
  - `app/api/ilova/kurs/savol-shikoyati/route.js`
  - `app/api/ilova/kurs/tolov/webhook/route.js`
  - `app/api/ilova/kurs/auth/route.js`
  - `lib/ip-cheklov.js`
  - `app/api/ilova/kurs/holat/route.js`
  - `app/api/admin/ilova-kurs/tahlil/route.js`
  - `test/ilova-kurs-bepul-bosqich.test.js`
  - `docs/K00-K01-BACKEND-AUDIT.md`
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
  - Frontend, API manzillari, real baza ma’lumotlari va deployga tegilmadi.
- **Avvalgi holat → hozirgi natija:**
  1. `duel/route.js`: `POST qoshilish` 10 daqiqadan oshgan `kutmoqda` xonasini `bekor` qilib `404` qaytaradi (eski xona orqali oflayn raqibdan `+15 XP` olish yopildi); yangi xonaga qo‘shilgach o‘quvchining o‘z eski `kutmoqda` xonasi yopiladi; `POST javob` da `$queryRaw` xavfsiz tekshiruv bilan o‘raldi.
  2. `mashq/route.js`: `POST belgila` da `deleteMany` / `P2025` himoyasi qo‘shildi (ikki marta bosish/qayta urinishda `500` yo‘q); 1-bosqich `GET` da `ilovaSavolBelgi` faqat bepul `sinf`/`abituriyent` testlari kesimida so‘raladi.
  3. `savol-shikoyati/route.js`: `shikoyatQulfiBilan` + `$transaction` (`User FOR UPDATE`) bilan parallel qayta urinishda dublikat `'yangi'` shikoyat yozilishi to‘sildi; `kursSavolBank` qidiruvi `savolBankDanSoni > 0` / `darsRaqam` / `urinishdaBormi` bilan chegaralandi.
  4. `tolov/webhook/route.js`: 1-bosqichda (`ilovaFaqatBepulBosqichmi()`) Payme/Click webhook’lari `503` (`sabab: 'bepul_bosqich'`) bilan to‘siladi.
  5. `auth/route.js` + `lib/ip-cheklov.js`: `ilova_email` va `royxat` IP kvotasi validatsiya/yaratish muvaffaqiyatidan keyingina yoziladi; maktab NAT uchun `ilova_tg` (`80/15 daq`) va `ilova_email` (`40/soat`) kengaytirildi.
  6. `holat/route.js`: ko‘p diktorli audioda faol diktor (`oxirgiDiktorSlug` → `standart` → `ovozlar[0]`) davomiyligi olinib, `audio/route.js` bilan `jamiSoniya`/`foiz` moslandi.
  7. `admin/ilova-kurs/tahlil/route.js`: ro‘yxat so‘roviga `duellarBirinchi`/`duellarIkkinchi` oxirgi `yakunlanganAt` sanasi qo‘shildi — jadval va kartochkadagi `oxirgiFaollikAt` bir xil bo‘ldi.
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js` → **103/103 o‘tdi** (12 to‘plam, 0 xato, 0 o‘tkazib yuborilgan, jumladan `B4`, `old = null` poyga testi va 7 ta yangi regressiya tekshiruvi).
  - `npx --no-install eslint --rule "no-undef: error"` (9 ta o‘zgargan fayl) → **0 xato, 0 ogohlantirish**.
  - Real Neon DB (faqat o‘qish): `ROUND3_DB_VERIFY_OK: {"tahlilRows":2,"freeBelgiRows":0}`.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 103/103 avtomatik backend testlari + ESLint (`no-undef`) + real Neon DB read-only so‘rov tekshiruvi.
  - **Xato:** 0.
  - **Sinalmadi:** jonli DB yozish/yuklama testi (load test), bazada tasdiqlangan bepul kontent bilan E2E, Telegram va ikki real qurilma sinovi.
- **Dalil manzili:** `docs/K00-K01-BACKEND-AUDIT.md`, `test/ilova-kurs-bepul-bosqich.test.js` (1735–2096-qatorlar).
- **Keyingi qadam va orqaga qaytish:** `Codex` mustaqil auditi (`103/103` va yangi 7 ta tuzatish bo‘yicha). Orqaga qaytish: faqat yuqoridagi backend fayllarini `git checkout -- <fayl>` bilan bekor qilish; baza o‘zgartirilmagan; deploy yo‘q.

### K01 · 15.12.2026 · Antigravity (Backend Core) · boshlash (qayta audit — oxirgi 4 ta backend tuzatish)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Vazifa:**
  1. `lib/ilova-kurs-reyting.js`: barcha reyting/TOP-5 so‘rovlaridan `'moderator'` rolini ham (`['admin', 'superadmin', 'moderator']`) chiqarish.
  2. `app/api/admin/ilova-kurs/audio/route.js`: `ovoz_saqla` da `manbaTuri === 'blob'` uchun `audioUrl` tekshiruvi va saqlashni tuzatish, `P2025` da `404` qaytarish.
  3. `app/api/telegram/webhook/route.js`: `sayt:tolov:` 1-klik tugmasida `isBanned` va 1-bosqich (`ilovaFaqatBepulBosqichmi()`) cheklovini qo‘shish.
  4. `app/api/ilova/kurs/test/route.js`: `tozaJavoblar` da kalitlar sonini (`<= 300`) chegaralash.
- **Chegaralar:** Frontend, API manzillari, real baza ma’lumotlari va deployga tegilmaydi.

### K01 · 15.12.2026 · Antigravity (Backend Core) · qayta topshirish (qayta audit — 4 ta tuzatish, 104/104)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `lib/ilova-kurs-reyting.js`
  - `app/api/admin/ilova-kurs/audio/route.js`
  - `app/api/telegram/webhook/route.js`
  - `app/api/ilova/kurs/test/route.js`
  - `test/ilova-kurs-bepul-bosqich.test.js`
  - `docs/K00-K01-BACKEND-AUDIT.md`
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
  - Frontend, API manzillari, real baza ma’lumotlari va deployga tegilmadi.
- **Avvalgi holat → hozirgi natija:**
  1. `lib/ilova-kurs-reyting.js`: barcha reyting/TOP-5 Prisma va SQL filtrlaridan `'moderator'` roli ham (`['admin', 'superadmin', 'moderator']`) chiqarildi — admin panelda kalitlarni ko‘ra oladigan moderator o‘quvchi TOP-5 jadvaliga tushmaydi.
  2. `app/api/admin/ilova-kurs/audio/route.js`: `ovoz_saqla` da `manbaTuri === 'blob'` uchun `audioUrl` HTTPS tekshiruvi qo‘shildi (`audioUrl: null` saqlanishining oldi olindi); `P2025` da `500` o‘rniga `404` qaytariladi.
  3. `app/api/telegram/webhook/route.js`: `sayt:tolov:` 1-klik tugmasida `user.isBanned` rad etiladi va 1-bosqichda (`ilovaFaqatBepulBosqichmi()`) «Tasdiqlash» tugmasi to‘siladi.
  4. `app/api/ilova/kurs/test/route.js`: `tozaJavoblar` da kalitlar soni `300` ta bilan cheklandi (`javoblar` JSON shishishining oldi olindi).
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js` → **104/104 o‘tdi** (12 to‘plam, 0 xato, 0 o‘tkazib yuborilgan).
  - `npx --no-install eslint --rule "no-undef: error"` (5 ta o‘zgargan fayl) → **0 xato, 0 ogohlantirish**.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 104/104 avtomatik backend testlari + ESLint (`no-undef`).
  - **Xato:** 0.
  - **Sinalmadi:** jonli DB yozish/yuklama testi (load test), bazada tasdiqlangan bepul kontent bilan E2E, Telegram va ikki real qurilma sinovi.
- **Dalil manzili:** `docs/K00-K01-BACKEND-AUDIT.md`, `test/ilova-kurs-bepul-bosqich.test.js` (2098–2250-qatorlar).
- **Keyingi qadam va orqaga qaytish:** `Codex` mustaqil auditi (`104/104`). Orqaga qaytish: faqat yuqoridagi backend fayllarini `git checkout -- <fayl>` bilan bekor qilish; baza o‘zgartirilmagan; deploy yo‘q.

### K01 · Codex · yangi tekshiruv va dizayn
- 711a2f0 mahalliy ish nusxasi. 104/104 qayta tekshirildi. IlovaDuelJangEkrani.jsx, IlovaTestEkrani.jsx va IlovaQuizShishasi.module.css. Maqsad — javob rasmlarini duelda ko‘rsatish, kichik telefonda quiz boshqaruvini yaxshilash. Serverga tegilmaydi.

### K01 · 16.12.2026 · Codex · mustaqil qayta sinov va dizayn topshirildi
- Mahalliy main 711a2f0 va ish nusxasi. Backend 104/104, 12 to‘plam, 0 xato yoki tashlab ketilgan test. Audio 21 va 24 soniya ikki tartibda, P2002 qayta tekshiruvli ssenariy o‘tdi. Oldingi audio e’tirozi shu ssenariy doirasida yopildi. TOP-5 moderator filtri, admin audio HTTPS va P2025, Telegram tasdiq cheklovi, 300 javob chegarasi kod va test bilan tekshirildi.
- IlovaDuelJangEkrani.jsx, IlovaTestEkrani.jsx, IlovaQuizShishasi.module.css. Duel avval faqat variant matnini ko‘rsatardi. Rasm, qayta yuklash, bosqich ko‘rsatkichi va quiz navigatsiyasi qo‘shildi yoki yaxshilandi. API, kesh va baholash o‘zgarmadi. Qaytarishda shu uch faylning faqat mazkur o‘zgarishlarini ajrating.
- Yakuniy node --test test/ilova-kurs*.test.js 104/104, ESLint no-undef 0 xato. Chrome emulyatsiyasi 390×844 ikki tema va 320×744 tungi quiz. 2-savolga o‘tish ishladi, gorizontal ortiqcha kenglik 0 px. 390×844 duelda sun’iy uzilgan variant rasmi qayta ochildi (naturalWidth 230). Dalil — Codex outputs/QuizDuel, work/audit104.txt. Namuna ma’lumotlar. K01 umumiy qabul qilish uchun haqiqiy kontent, jonli Telegram va ikki qurilma sinovi qolgan. Yuklama tekshirilmagan. Deploy yo‘q.

### K02 · 16.12.2026 · Antigravity · boshlash
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows).
- **Maqsad:** `/ilova` ni umumiy qobiq sifatida ochish (`app/ilova/layout.js`, `app/ilova/page.js`, `app/ilova/IlovaUmumiyQobiq.jsx`, `lib/ilova-marshrut.js`); eski `/ilova/kurs` kirishini 301/308 yo‘naltirishsiz saqlab, ikkala manzilda bitta holat (`useIlovaKursHolat`), bitta navigatsiya va bitta `AudioMarkaz` pleyerini ta’minlash.
- **Chegaralar:** Bo‘lim marshrutlarini ajratish (`K03`), Telegram/QR tarqatish (`K04`), manifest/SW scope almashtirish (`K05`), API manzillari, real baza ma’lumotlari va deployga tegilmaydi.

### K02 · 16.12.2026 · Antigravity · bajarildi (avtomatik testlar va lint bilan)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `lib/ilova-marshrut.js` (yangi — `ilovaYoliniNormalla`, `ilovaQobiqYolimi`, `ilovaAsosiyManzil`, `ilovaKirishYoliYasa`)
  - `app/ilova/IlovaUmumiyQobiq.jsx` (yangi — `/ilova` va `/ilova/kurs` uchun yagona doimiy qobiq; QR va 404 yo‘llarini `children` ga o‘tkazadi)
  - `app/ilova/layout.js` (yangi — umumiy `viewport`, `metadata`, Zumrad shisha `<style>` va `<IlovaUmumiyQobiq>`)
  - `app/ilova/page.js` (yangi — `/ilova` kirish nuqtasi, 301/308 yo‘naltirishsiz)
  - `app/ilova/kurs/layout.js` (takroriy uslub va qobiqni olib tashlab pass-through qilindi)
  - `app/ilova/kurs/page.js` (eski `/ilova/kurs` 301/308 siz ota qobiqqa bog‘landi)
  - `app/ilova/kurs/IlovaModallarQobiq.jsx`, `IlovaProfilModalVaTelegram.jsx`, `IlovaReklamaSahifa.jsx` (tashqi brauzer havolasi va `signOut` `callbackUrl` joriy `/ilova` yoki `/ilova/kurs` manzilini saqlaydi)
  - `test/ilova-kurs-k02-qobiq.test.js` (yangi — 3 ta K02 qobiq/marshrut testi)
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
  - Manifest (`/ilova/kurs/manifest.webmanifest?v=jda-safe1`), SW scope, API, real baza va deployga tegilmadi.
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js` → **107/107 o‘tdi** (12 to‘plam, 0 xato, 0 o‘tkazib yuborilgan).
  - `npx --no-install eslint --rule "no-undef: error"` (10 ta tegilgan fayl) → **0 xato** (2 ta eski `no-img-element` ogohlantirishi).
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 107/107 avtomatik testlar va ESLint `no-undef`.
  - **Xato:** 0.
  - **Sinalmadi:** jonli brauzer / Next.js serverda `/ilova`, `/ilova/kurs` va `/ilova/kurs/qr/[token]` vizual sinovi hamda `npm run build` (`K06` da toza nusxada).
- **Keyingi qadam va orqaga qaytish:** Foydalanuvchi ruxsati bilan **K03** (bo‘lim marshrutlari: `/ilova/testlar`, `/ilova/duel`, `/ilova/reyting`, `/ilova/profil`, `/ilova/audio`). Orqaga qaytish: yangi 4 ta faylni o‘chirish va eski 5 ta faylni `git checkout` bilan qaytarish; baza o‘zgarmagan; deploy yo‘q.

### K02 · 16.12.2026 · Antigravity · qayta audit tuzatishlari (108/108)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `app/ilova/kurs/useIlovaKursHolat.js` (`tarixHolatiQosh` orqali `pushState` va `replaceState` da Next.js App Router ichki `window.history.state` saqlanadi)
  - `app/ilova/kurs/IlovaModallarQobiq.jsx` (`ornatilganIlovaYoli()` — K05 da manifest scope `/ilova` ga o‘tguncha `#ochish` havolasi eski PWA scope `/ilova/kurs` bilan mos qoldirildi)
  - `app/ilova/kurs/IlovaKursIlova.jsx` (logotip bosilganda to‘g‘ridan-to‘g‘ri `s.setTab('markaz')` emas, yagona `tabniTanla('markaz')` orqali qaytadi)
  - `test/ilova-kurs-k02-qobiq.test.js` (3 ta audit tuzatishi uchun regressiya testi qo‘shildi)
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js` → **108/108 o‘tdi** (12 to‘plam, 0 xato, 0 o‘tkazib yuborilgan).
  - `npx --no-install eslint --rule "no-undef: error"` (4 ta tegilgan fayl) → **0 xato** (2 ta eski `no-img-element` ogohlantirishi).
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 108/108 avtomatik testlar + butun `app/ilova`, `lib/ilova*`, `app/api/ilova`, `app/api/admin/ilova-kurs` bo‘ylab to‘liq ESLint (`0` xato) + `140/140` statik asset mavjudligi + lokal `npm run build` (Next.js 16.4.6 Turbopack, `300/300` sahifa) + jonli `next start` HTTP/SSR sinovi (`/ilova` 200, `/ilova/kurs` 200, `/ilova/kurs/qr/testtoken123456` 200 + QR HTML, `/ilova/yoq-sahifa-404` 404, `/ilova-sw.js` `Service-Worker-Allowed: /`, `0` kirill).
  - **Xato:** 0.
  - **Sinalmadi:** real telefon (iOS Safari / Android Chrome) va Telegram jonli kirish sinovi (`K03`–`K05` dan keyin `K06` da to‘liq tekshiriladi).
- **Keyingi qadam:** Foydalanuvchi ruxsati bilan **K03** (bo‘lim marshrutlarini ajratish). Deploy yo‘q.

### K01–K02 · 16.12.2026 · Antigravity · chuqur audit A tuzatishlari (audiokitob sinf guruhlash + 3 ta backend tozalash, 109/109)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `lib/ilova-bepul.js` (`bepulAudiolarniTartibla` — turli sinf audiokitoblarini `7 → 8 → 9 → 10-sinf` va ichki bob tartibida guruhlaydi)
  - `app/api/ilova/kurs/holat/route.js` (1-bosqich audiolarini `bepulAudiolarniTartibla` bilan tartiblash va `haqiqiyKursId` qo‘shish; 1-bosqich `_count.urinishlar` va 2-bosqich reyting filtrlaridan `moderator` hamda bloklangan/adminlarni chiqarish)
  - `app/ilova/kurs/IlovaAudioBolimi.jsx` (2+ audiokitob bo‘lganda sinf/kitob filtri, bob ostida `kursNomi` yorlig‘i va filtrlangan `navbat` bilan oldingi/keyingi bob o‘tishi)
  - `app/api/admin/ilova-kurs/route.js` (statistika va 3x<80% hisobida `'moderator'` roli ham chiqarildi)
  - `lib/ilova-daraxt.js` (`yettiKategoriyaTaminla` da bo‘sh bazadagi parallel `create` uchun `P2002` himoyasi)
  - `test/ilova-kurs-bepul-bosqich.test.js` (audiokitob sinf tartibi, `moderator` filtri va `P2002` seed regressiya testi)
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js` → **109/109 o‘tdi** (12 to‘plam, 0 xato, 0 o‘tkazib yuborilgan).
  - `npx --no-install eslint --rule "no-undef: error"` (6 ta tegilgan fayl) → **0 xato** (1 ta eski `no-img-element` ogohlantirishi).
  - Kirill harflari: `0` ta.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 109/109 avtomatik testlar + ESLint `no-undef`.
  - **Xato:** 0.
  - **Sinalmadi:** bazada `bepul = true` audioboblar bilan jonli UI sinovi (hali real bazaga tegilmadi).
- **Keyingi qadam:** Foydalanuvchi ruxsati bilan **K03** (bo‘lim marshrutlarini ajratish). Deploy yo‘q.

### K03 · 16.12.2026 · Antigravity · boshlash
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows).
- **Maqsad:** `/ilova/testlar`, `/ilova/duel`, `/ilova/reyting`, `/ilova/profil`, `/ilova/audio` bo‘lim marshrutlarini ochish; yagona `useIlovaKursHolat` va `AudioMarkaz` pleyerini bo‘limlararo uzilmasdan saqlash; sahifa yangilash (F5), orqaga tugmasi va eski `/ilova/kurs?tab=...` mosligini ta’minlash.
- **Chegaralar:** Telegram/QR tarqatish (`K04`), PWA manifest/SW scope (`K05`), API manzillari, real baza ma’lumotlari va deployga tegilmaydi.

### K03 · 16.12.2026 · Antigravity · bajarildi (testlar, lint, build va jonli HTTP/SSR bilan)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `lib/ilova-marshrut.js` (`ILOVA_BOLIMLAR`, `ILOVA_BOLIM_YOLLARI`, `ilovaYoldanBolimOl`, `ilovaBolimManzili`, yangilangan `ILOVA_QOBIQ_YOLLARI` va `ilovaKirishYoliYasa`)
  - `app/ilova/testlar/page.js`, `app/ilova/duel/page.js`, `app/ilova/reyting/page.js`, `app/ilova/profil/page.js`, `app/ilova/audio/page.js` (yangi — 301/308 yo‘naltirishsiz, doimiy `IlovaUmumiyQobiq` ichida)
  - `app/ilova/kurs/useIlovaKursHolat.js` (bo‘limlarni URL bilan ikki tomonlama sinxronlash, `audio` bo‘limi, `history.state` ni saqlovchi `pushState`/`replaceState`, SW xabarlarini ikki manzilda tushunish)
  - `app/ilova/kurs/IlovaKursIlova.jsx` (`s.tab === 'audio'` uchun `<AudioKitobJoy>` + bo‘sh katalog ekrani; `qaytish` tekshiruvini `/ilova/profil?tg=profil` ga moslash)
  - `app/ilova/kurs/IlovaBoshSahifa.jsx` (`BepulMarkaz` da «Audiokitoblar» tugmalari `tanla('audio')` orqali `/ilova/audio` ga o‘tadi)
  - `app/ilova/kurs/IlovaAudioBolimi.jsx` (2+ kitobda yuqori pleyer sarlavhasiga `kursNomi` qo‘shildi)
  - `test/ilova-kurs-k03-marshrutlar.test.js` (yangi — 4 ta K03 marshrut/sinxron testi)
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js` → **113/113 o‘tdi** (12 to‘plam, 0 xato, 0 o‘tkazib yuborilgan).
  - `npx --no-install eslint --rule "no-undef: error"` (11 ta fayl) → **0 xato** (3 ta eski `no-img-element` ogohlantirishi).
  - Lokal `npm run build` → **`305/305` sahifa, `0` xato** (`/ilova`, `/ilova/testlar`, `/ilova/duel`, `/ilova/reyting`, `/ilova/profil`, `/ilova/audio`, `/ilova/kurs`, `/ilova/kurs/qr/[token]`).
  - Jonli `next start` HTTP/SSR sinovi → barcha 8 ta `/ilova*` yo‘li `200 OK`, redirect yo‘q, `jda-ilova-qobiq: 1`, `noindex`; `/ilova/kurs/qr/...` `200 OK` + QR HTML; `/ilova/yoq-sahifa-404` `404`.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 113/113 avtomatik testlar, ESLint `no-undef`, `npm run build`, jonli HTTP/SSR sinovi.
  - **Xato:** 0.
  - **Sinalmadi:** real telefonda fon audio davomiyligi, Back/F5 va jonli Telegram kirish sinovi (`K06`).
- **Keyingi qadam va orqaga qaytish:** Foydalanuvchi ruxsati bilan **K04** (Telegram, QR, duel, email va sayt havolalarini ikki manzilga moslash). Orqaga qaytish: yangi 5 ta sahifa + K03 testini o‘chirish va 5 ta faylni `git checkout` qilish; baza o‘zgarmagan; deploy yo‘q.

### K03 · 16.12.2026 · Antigravity · qayta audit 4 ta tuzatish (113/113)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `lib/ilova-marshrut.js` (`ilovaBolimManzili` da bir martalik `tg`/`duel` tozalash + `ilovaOrnatilganManzilYasa` orqali `/ilova/<bolim>` dan eski PWA scope `/ilova/kurs?tab=<bolim>` ga maqsadni yo‘qotmay uzatish)
  - `app/ilova/kurs/useIlovaKursHolat.js` (`setTab` da `window.history.state?.jdaQavat` tekshiruvi bilan ortiqcha Back tarix qavatlarini yig‘maslik)
  - `app/ilova/kurs/IlovaModallarQobiq.jsx` (`ornatilganIlovaYoli` → `ilovaOrnatilganManzilYasa`)
  - `app/ilova/kurs/IlovaKursIlova.jsx` (`tabniTanla` da boshqa bo‘limga o‘tilganda `qaytish` Telegram bannerini bir martalik tozalash)
  - `test/ilova-kurs-k03-marshrutlar.test.js` (4 ta audit tuzatishi uchun regressiya tekshiruvlari)
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js` → **113/113 o‘tdi** (12 to‘plam, 0 xato, 0 o‘tkazib yuborilgan).
  - `npx --no-install eslint --rule "no-undef: error"` (5 ta tegilgan fayl) → **0 xato** (2 ta eski `no-img-element` ogohlantirishi).
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 113/113 ilova testlari + 22/22 umumiy sayt (QR, Telegram, xavfsizlik, SEO/sitemap) testlari + ESLint `no-undef` (`0` xato) + lokal `npm run build` (`305/305` sahifa, `0` xato) + jonli `next start` HTTP/SSR sinovi (10/10 yo‘l aniq).
  - **Xato:** 0.
  - **Sinalmadi:** real telefon / Telegram jonli sinovi (`K06`).
- **Keyingi qadam:** Foydalanuvchi ruxsati bilan **K04** (kirish integratsiyasi: QR, Telegram, duel va sayt havolalari). Deploy yo‘q.

### K04 · 16.12.2026 · Antigravity · boshlash
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows).
- **Maqsad:** `/ilova/qr/[token]` ni ochish (eski `/ilova/kurs/qr/[token]` ni saqlab); `lib/qr-skaner.js` va `IlovaQrSkanerModal.jsx` da ikkala QR yo‘lini qabul qilish; Telegram (`lib/ilova-kurs-auth.js`, `app/api/telegram/webhook/route.js`, `app/profil/telegram/page.js`), duel (`IlovaDuelJangEkrani.jsx`), bildirishnomalar (`lib/ilova-bildirishnoma.js`, `lib/ilova-kreativ-eslatma.js`, `lib/ilova-tolov.js`) va sayt tugmalarini (`app/page.js`) `/ilova` ga moslash.
- **Chegaralar:** PWA manifest va SW scope (`K05`), API manzillari, real baza ma’lumotlari va deployga tegilmaydi.

### K04 · 16.12.2026 · Antigravity · yakunlandi (137/137 test, build va SSR o‘tdi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `app/ilova/qr/[token]/page.js` (yangi — `/ilova/kurs/qr/[token]/page` ni re-export qiladi)
  - `app/ilova/kurs/qr/[token]/page.js` (`ilovaAsosiyManzil(pathname)` bilan mos asosiy sahifaga qaytish)
  - `lib/qr-skaner.js` va `app/ilova/kurs/IlovaQrSkanerModal.jsx` (ikkala `/ilova/qr/<token>` va `/ilova/kurs/qr/<token>` yo‘llarini qabul qilish)
  - `app/ilova/kurs/IlovaAuthEkrani.jsx` (yangi QR yaratish manzili `/ilova/qr/<token>`)
  - `app/ilova/kurs/IlovaDuelJangEkrani.jsx` (duel ulashish havolasi `/ilova/duel?duel=<kod>`)
  - `app/profil/telegram/page.js` (`/ilova/profil` ga qaytish)
  - `app/api/telegram/webhook/route.js` (Profil → Ulash inline tugmasi `/ilova/profil?tg=profil`)
  - `lib/ilova-kurs-auth.js` (Telegram kirish, parol/kirish qaytish tugmalari `/ilova` va `/ilova?tg=kirish`)
  - `lib/ilova-kreativ-eslatma.js` (kreativ eslatma yo‘nalishlari `/ilova/reyting`, `/ilova/duel`, `/ilova/testlar`, `/ilova`)
  - `lib/ilova-bildirishnoma.js` (default va duel bildirishnomalari `/ilova` va `/ilova/duel?duel=<kod>`)
  - `lib/ilova-tolov.js` (to‘lov xabar havolalari `/ilova`)
  - `app/page.js` (bosh sahifa CTA tugmalari `/ilova`)
  - `test/ilova-kurs.test.js`, `test/ilova-kurs-tolov-sinov-audit.test.js` (K04 manzil kutishlari yangilandi)
  - `test/ilova-kurs-k04-integratsiya.test.js` (yangi — 6 ta K04 integratsiya testi)
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js test/qr-skaner.test.js test/telegram-yonaltirish.test.js test/xavfsizlik.test.js test/sitemap-seo.test.js` → **137/137 o‘tdi** (19 to‘plam, 0 xato, 0 o‘tkazib yuborilgan).
  - `npx --no-install eslint --rule "no-undef: error"` (13 ta o‘zgartirilgan K04 fayli) → **0 xato** (4 ta eski `no-img-element` ogohlantirishi).
  - Kirill tekshiruvi (14 ta K04 fayli) → **0 ta ortiqcha kirill harfi**.
  - Lokal `npm run build` → **`305/305` sahifa, `0` xato** (`/ilova/qr/[token]` va `/ilova/kurs/qr/[token]` ikkalasi ham `ƒ Dynamic` sifatida yig‘ildi).
  - Jonli `next start` HTTP/SSR sinovi (12 ta URL) → barcha `/ilova*` yo‘llar `200 OK`, redirect yo‘q, `qobiqCount: 1`, `noindex`, navbar sizishi yo‘q; `/ilova/qr/testtoken123456` va `/ilova/kurs/qr/testtoken123456` ikkalasi `200 OK` + QR HTML; `/ilova/yoq-sahifa-404` `404`; `/` bosh sahifa `href="/ilova"` bor va eski `href="/ilova/kurs"` qolmagan.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 137/137 avtomatik testlar, ESLint `no-undef`, kirill tekshiruvi, lokal `npm run build`, jonli HTTP/SSR sinovi.
  - **Xato:** 0.
  - **Sinalmadi:** real Telegram bot, telefon kamerasi QR skaneri va push klik jonli sinovi (`K06`).
- **Keyingi qadam va orqaga qaytish:** Foydalanuvchi ruxsati bilan **K05** (PWA: `manifest.webmanifest`, `public/ilova-sw.js`, `lib/ilova-push-client.js`, o‘rnatilgan ilova `#ochish` ko‘prigini `/ilova` ga o‘tkazish). Orqaga qaytish: `app/ilova/qr/[token]/page.js` va `test/ilova-kurs-k04-integratsiya.test.js` ni o‘chirib, qolgan K04 fayllarini `git checkout` qilish; baza o‘zgarmagan; deploy yo‘q.

### K04 · 17.12.2026 · Antigravity · ikki bosqichli audit 7 ta tuzatish (138/138)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `app/ilova/kurs/useIlovaKursHolat.js` (`arenaOyinOchiq` qavati `ichkiQavatSoni` ga qo‘shildi, `onPopState` da Back/Forward URL sinxronizatsiyasi qo‘shildi, `setTab('markaz')` da `jdaQavat: 0` tozalandi)
  - `app/ilova/kurs/IlovaArena.jsx` va `app/ilova/kurs/IlovaKursIlova.jsx` (Arena o‘yin `Back` da `/ilova` ga buzilish oldi olindi, `onOyinOchiq` ulandi, ortiqcha `history.pushState` olib tashlandi)
  - `app/api/ilova/kurs/push/route.js` (`havola: '/ilova/profil'`)
  - `app/api/ilova/kurs/sinov/route.js` (`https://www.jdakimyo.uz/ilova`)
  - `app/api/admin/ilova-kurs/route.js` (`havola: '/ilova'` va `https://www.jdakimyo.uz/ilova`)
  - `app/admin/ilova-kurs/IlovaKursBoshqaruvi.jsx` va `app/admin/ilova-kurs/AzolarMarkazi.jsx` (admin havolalari `/ilova`)
  - `public/ilova/kurs/ornatish-qr.svg` (`https://www.jdakimyo.uz/ilova` ga yangilandi va `jsQR` bilan dekod qilib tasdiqlandi)
  - `app/robots.js` (`'/ilova/'` → `'/ilova'`)
  - `test/ilova-kurs-k04-integratsiya.test.js` (barcha 7 ta audit tuzatishi + QR SVG dekod regressiya testi qo‘shildi)
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js test/qr-skaner.test.js test/telegram-yonaltirish.test.js test/xavfsizlik.test.js test/sitemap-seo.test.js` → **138/138 o‘tdi** (19 to‘plam, 0 xato, 0 o‘tkazib yuborilgan).
  - `npx --no-install eslint --rule "no-undef: error"` (9 ta tegilgan fayl) → **0 xato** (1 ta eski `no-img-element` ogohlantirishi).
  - Kirill tekshiruvi (10 ta fayl) → **0 ta ortiqcha kirill harfi**.
  - Lokal `npm run build` → **`305/305` sahifa, `0` xato**.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 138/138 avtomatik testlar, QR SVG `jsQR` dekod tekshiruvi, ESLint `no-undef`, kirill tekshiruvi, lokal `npm run build`.
  - **Xato:** 0.
  - **Sinalmadi:** real telefon brauzerida Arena `Back`/`Forward` va jonli Telegram/push sinovi (`K06`).
- **Keyingi qadam:** Foydalanuvchi ruxsati bilan **K05** (PWA: `manifest.webmanifest`, `public/ilova-sw.js`, `lib/ilova-push-client.js`, o‘rnatilgan ilova `#ochish` ko‘prigi). Baza o‘zgarmagan, deploy yo‘q.

### K05 · 17.12.2026 · Antigravity · boshlash
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows).
- **Maqsad:** `public/ilova/kurs/manifest.webmanifest` da eski ilova identifikatorini saqlab (`"id": "/ilova/kurs"`), `start_url` va `scope` ni `/ilova` ga o‘tkazish; `public/ilova-sw.js` da `jda-ilova-static-v4` va `jda-ilova-runtime-v4` keshlarini saqlagan holda oflayn qaytish, `push` va `notificationclick` fokusini aynan `/ilova` va `/ilova/*` ga kengaytirish (`/admin` va QR oynalariga tegmasdan); `lib/ilova-push-client.js` va `useIlovaKursHolat.js` da `/ilova` scope ro‘yxatdan o‘tkazish hamda eski `/ilova/kurs` push obunasini dublikatsiz boshqarish; `ilovaOrnatilganManzilYasa` ni yangi `/ilova` scope ga moslash.
- **Chegaralar:** API manzillari, real baza ma’lumotlari, kesh versiyalari (`v4`), ikonkalar va deployga tegilmaydi.

### K05 · 17.12.2026 · Antigravity · yakunlandi (141/141 test, build va HTTP/SW header sinovi o‘tdi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `public/ilova/kurs/manifest.webmanifest` (`"id": "/ilova/kurs"` eski ilova identifikatori saqlandi — ikkinchi ikonka paydo bo‘lmaydi; `"start_url": "/ilova"`, `"scope": "/ilova"`, barcha 3 ta ikonka o‘zgarishsiz)
  - `public/ilova-sw.js` (`jda-ilova-static-v4` va `jda-ilova-runtime-v4` keshlari saqlandi; `ilovaYolimi` va `ilovaQrYolimi` bilan `notificationclick` faqat `/ilova` va `/ilova/*` oynalarini fokuslaydi, `/admin`, sayt va QR oynalariga tegmaydi; `OFFLINE_HTML` va `push` default manzili `/ilova`)
  - `lib/ilova-push-client.js` (`register('/ilova-sw.js', { scope: '/ilova' })`; `lokalPushObunaBormi` va `pushdanChiqish` ham `/ilova`, ham eski `/ilova/kurs` scope larini qo‘llaydi; yangi `/ilova` worker faollashib obuna saqlangandan keyingina eski `/ilova/kurs` dublikat push endpoint tozalanadi)
  - `app/ilova/kurs/useIlovaKursHolat.js` (`register('/ilova-sw.js', { scope: '/ilova' })`, SW xabar fallback `'/ilova'`)
  - `lib/ilova-marshrut.js` va `app/ilova/kurs/IlovaModallarQobiq.jsx` (`ilovaOrnatilganManzilYasa` endi yangi `/ilova` scope ichida bo‘lim va `tg`/`duel` parametrlarini saqlaydi)
  - `test/ilova-kurs-k03-marshrutlar.test.js`, `test/ilova-kurs-p0.test.js` (K05 `/ilova` scope kutishlari yangilandi)
  - `test/ilova-kurs-k05-pwa.test.js` (yangi — 3 ta K05 manifest, SW VM sandbox va push client testi)
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js test/qr-skaner.test.js test/telegram-yonaltirish.test.js test/xavfsizlik.test.js test/sitemap-seo.test.js` → **141/141 o‘tdi** (19 to‘plam, 0 xato, 0 o‘tkazib yuborilgan).
  - `node --check public/ilova-sw.js` + `npx --no-install eslint --rule "no-undef: error"` (K05 fayllari) → **0 xato**.
  - Lokal `npm run build` → **`305/305` sahifa, `0` xato**.
  - Jonli `next start` HTTP/header sinovi → `/ilova/kurs/manifest.webmanifest?v=jda-safe1` (`200`, `id: /ilova/kurs`, `start_url: /ilova`, `scope: /ilova`, 3 ikonka); `/ilova-sw.js` (`200`, `Service-Worker-Allowed: /`, `Cache-Control: no-cache, no-store, must-revalidate`, `v4` keshlar); `/robots.txt` (`200`, `Disallow: /ilova`); `/ilova` (`200`, manifest link + `noindex`).
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 141/141 avtomatik testlar, SW VM sandbox, sintaksis/ESLint, lokal `npm run build`, jonli HTTP/header sinovi.
  - **Xato:** 0.
  - **Sinalmadi:** real Android Chrome, iPhone Safari va Windows Edge qurilmalarida eski `/ilova/kurs` o‘rnatmasidan yangilash, oflayn va jonli push klik sinovi (`K06`).
- **Keyingi qadam va orqaga qaytish:** `/ilova` ko‘chishining barcha kod bosqichlari (**K02–K05**) lokal yakunlandi. Foydalanuvchi tanloviga ko‘ra K05 auditi yoki yangi kontent bosqichlari (`10/15/20` dinamik test + `10` talik duel → `3 500` ta test importi → `30` ta krossvord → audiokitoblar `bepul = true`) → yakuniy `K06` tekshiruvi. Baza o‘zgarmagan, deploy yo‘q.

### K05 · 17.12.2026 · Antigravity · audit 3 ta tuzatish (142/142)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `lib/ilova-push-client.js` (`faolSwRegistratsiyaniKut` da `installing`/`waiting` worker bor paytda eski `/ilova/kurs` `navigator.serviceWorker.ready` bilan poygalashmaslik va faqat mos scope ni kutish)
  - `public/ilova-sw.js` (`/ilova/kurs/manifest.webmanifest` uchun network-first + oflayn kesh zaxirasi; `v4` keshlar saqlandi)
  - `lib/ilova-marshrut.js` (`ilovaOrnatilganManzilYasa` eski `/ilova/kurs` dan kelganda ikki tomonlama mos `/ilova/kurs?...` ni saqlaydi)
  - `test/ilova-kurs-k03-marshrutlar.test.js` va `test/ilova-kurs-k05-pwa.test.js` (manifest network-first VM testi va eski `/ilova/kurs` SW dan yangi `/ilova` SW ga push migratsiya runtime testi qo‘shildi)
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js test/qr-skaner.test.js test/telegram-yonaltirish.test.js test/xavfsizlik.test.js test/sitemap-seo.test.js` → **142/142 o‘tdi** (19 to‘plam, 0 xato, 0 o‘tkazib yuborilgan).
  - `node --check public/ilova-sw.js` + `npx --no-install eslint --rule "no-undef: error"` → **0 xato**.
  - Kirill tekshiruvi (5 ta fayl) → **0 ta ortiqcha kirill harfi**.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 142/142 avtomatik testlar, manifest network-first VM testi, push migratsiya runtime testi, sintaksis/ESLint.
  - **Xato:** 0.
  - **Sinalmadi:** real qurilmalarda PWA yangilash va jonli push sinovi (`K06`).
- **Keyingi qadam:** `/ilova` ko‘chishi (**K02–K05**) to‘liq audit qilinib yopildi. Foydalanuvchi ruxsati bilan 2-bosqich 1-qadam: dinamik `10/15/20` savolli test mexanizmi + `10` talik 1v1 Duel. Baza o‘zgarmagan, deploy yo‘q.

### 2.1 · 17.12.2026 · Antigravity · boshlash (Dinamik 10/15/20 test + 10 talik 1v1 Duel)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows).
- **Maqsad:** `lib/ilova-zanjir.js`, `app/api/ilova/kurs/test/route.js`, `app/api/ilova/kurs/holat/route.js`, `IlovaTestlarBolimi.jsx` va `IlovaKursIlova.jsx` da bepul sinf/abituriyent testlari uchun `10 / 15 / 20` savol tanlash (`<10` turkumlarda avtomatik «Barchasi»), har savolga `1` daqiqa taymer (`urinishVaqtDaqiqaOl`) va avvalgi urinishlardagi savollarni takrorlamasdan butun bankni aylantiruvchi aqlli tanlovni qo‘shish; `lib/ilova-kurs.js` da `DUEL_SAVOL_SONI = 10` hamda duel UI/bildirishnoma matnlarini `10` talikka o‘tkazish.
- **Chegaralar:** Prisma schema migratsiyasiz, real bazaga yozmasdan, mavjud 45 ta pullik kurs testi qoidalariga tegmasdan va deploy qilmasdan bajariladi.

### 2.1 · 17.12.2026 · Antigravity · yakunlandi (146/146 test, ESLint va build o‘tdi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `lib/ilova-zanjir.js` (`DINAMIK_SAVOL_TANLOVLARI`, `dinamikSavolVariantlari`, `dinamikSavolSoniniNormalla`, `urinishVaqtDaqiqaOl`, va ko‘rilish soni + urinish navbati bo‘yicha takrorlanmaydigan `savolBankidanTanla`)
  - `app/api/ilova/kurs/test/route.js` (`boshlash` da `savolSoni` tanlash, avvalgi urinishlardagi savollarni takrorlamaslik, `urinishVaqtDaqiqaOl` bo‘yicha `1` daqiqa/savol taymer)
  - `app/api/ilova/kurs/holat/route.js` (1-bosqichda `kursSavolBank.groupBy` bilan yengil bank sanoqlari, `bankSavollarSoni`, `dinamikTanlovlar`, `jarayonda` taymeri uchun `urinishVaqtDaqiqaOl`)
  - `app/ilova/kurs/IlovaTestlarBolimi.jsx` va `app/ilova/kurs/IlovaKursIlova.jsx` (`10 ta / 15 ta / 20 ta` tanlov tugmalari, `<10` turkumlarda «Barchasi», baza hajmi ko‘rsatkichi, `onQaytaYech` da oxirgi tanlangan sonni saqlash)
  - `lib/ilova-kurs.js` (`DUEL_SAVOL_SONI = 10`), `lib/ilova-bepul.js`, `lib/ilova-bildirishnoma.js`, `app/ilova/kurs/IlovaDuelBolimi.jsx`, `app/ilova/kurs/IlovaDuelJangEkrani.jsx`
  - `test/ilova-kurs-dinamik-test-va-duel10.test.js` (yangi — 4 ta kengaytirilgan test), `test/ilova-kurs-bepul-bosqich.test.js`, `test/ilova-kurs-v3-regressiya.test.js`
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js test/qr-skaner.test.js test/telegram-yonaltirish.test.js test/xavfsizlik.test.js test/sitemap-seo.test.js` → **146/146 o‘tdi** (20 to‘plam, 0 xato, 0 o‘tkazib yuborilgan).
  - `npx --no-install eslint --rule "no-undef: error"` (10 ta o‘zgartirilgan fayl) → **0 xato**.
  - Kirill tekshiruvi (11 ta fayl) → **0 ta ortiqcha kirill harfi**.
  - Lokal `npm run build` → **`305/305` sahifa, `0` xato**.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 146/146 avtomatik testlar, 50 talik bankda 4 ta ketma-ket urinishda takrorlanmaslik sinovi, ESLint, kirill tekshiruvi, lokal `npm run build`.
  - **Xato:** 0.
  - **Sinalmadi:** real 3 500 ta test importidan so‘ng jonli brauzerda `10/15/20` tanlash va `10` talik duel o‘ynash (`2.2` va `K06`).
- **Keyingi qadam:** Foydalanuvchi tanloviga ko‘ra `2.1` auditi yoki **2.2-qadam**: `3 500` ta turkumlangan sinf testini (`7-sinf: 500`, `8-sinf: 1 000`, `9-sinf: 1 000`, `10-sinf: 1 000`) avval **quruq tekshiruv (dry-run, bazaga yozmasdan)** qilib, to‘liq hisobotni ko‘rsatish. Baza o‘zgarmagan, deploy yo‘q.

### 2.2 · 17.12.2026 · Antigravity · boshlash (3 500 ta sinf testi importi — foydalanuvchi ruxsati bilan)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar, Neon PostgreSQL (Prisma 5.22).
- **Maqsad:** Quruq tekshiruvda `3 500 / 3 500` yaroqli chiqqan 4 ta fayl (`7-sinf: 500`, `8-sinf: 1 000`, `9-sinf: 1 000`, `10-sinf: 1 000`; `7-sinf 1000` qo‘shilmaydi) bo‘yicha `quiz-testlar` ostida 4 ta bepul sinf bo‘limi (`7..10-sinf-testlari`), 40 ta `KursMavzuTest` (`testTuri: 'sinf'`) va 3 500 ta `KursSavolBank` savolini idempotent tarzda yozish.
- **Chegaralar:** Mavjud `45` ta pullik kurs testi va `1 800` ta pullik savol bankiga tegilmaydi; deploy yo‘q.

### 2.2 · 17.12.2026 · Antigravity · yakunlandi (3 500 ta sinf testi va 40 ta turkum Neon bazasiga yozildi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar, Neon PostgreSQL (Prisma 5.22).
- **Bazadagi natijalar (jonli tekshiruv bilan tasdiqlangan):**
  - `quiz-testlar` (`cmx4t354z0004a9g1tgxy8sfg`) ostida 4 ta bepul sinf bo‘limi yaratildi (`7-sinf-testlari`, `8-sinf-testlari`, `9-sinf-testlari`, `10-sinf-testlari`; `ketmaKet: false`, `narxSom: 0`, `faol: true`).
  - **`40` ta `KursMavzuTest`** (`sinf-7-turkum-01..10`, `sinf-8-turkum-01..10`, `sinf-9-turkum-01..10`, `sinf-10-turkum-01..10`; `testTuri: 'sinf'`, `holat: 'faol'`, `savolBankDanSoni: 10`).
  - **`3 500` ta `KursSavolBank`** savoli yozildi (`7-sinf: 500`, `8-sinf: 1 000`, `9-sinf: 1 000`, `10-sinf: 1 000`; `7-sinf 1000` qo‘shilmadi).
  - Mavjud **`45` ta pullik `kurs` testi** (`45 → 45`) va **`1 800` ta pullik savol banki** (`1 800 → 5 300`, aynan `+3 500`) daxlsiz saqlandi.
  - Kirill tekshiruvi (barcha `3 500` yangi savol + variantlar) → **`0` ta kirill**.
  - Jonli `groupBy` tekshiruvi: `40/40` turkum bog‘langan (`min: 5`, `max: 491`, `jami: 3 500`, to‘suvchi video/PDF/masala: `0/0/0`).
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** quruq tekshiruv (`3 500/3 500`), idempotent import, jonli Prisma `count` va `groupBy` nazorati, kirill tekshiruvi.
  - **Xato:** 0.
  - **Sinalmadi:** jonli brauzerda har bir sinf turkumidan test yechish va 10 talik duel o‘ynash (`K06`).
- **Keyingi qadam:** Foydalanuvchi ruxsati bilan **2.3-qadam**: Google Drive’dagi **`30` ta krossvord**ni (`9-sinf: 12`, `10-sinf: 18`) yuklab olib tahlil qilish, harf to‘qnashuvlarini `0` xatolik bilan tekshirib **Kimyo Arena** ga ulash. Deploy yo‘q.

### 2.3 · 17.12.2026 · Antigravity · boshlash (30 ta krossvordni Kimyo Arena ga ulash — foydalanuvchi ruxsati bilan)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Maqsad:** Google Drive’dan yuklab olingan va `0` to‘qnashuv / `0` xato bilan tekshirilgan `30` ta krossvordni (`9-sinf: 12`, `10-sinf: 18`, jami `419` ta so‘z) alohida `app/ilova/kurs/arenaKrossvordlar.js` moduli orqali `app/ilova/kurs/arenaOyinlar.js` ga ulash; mavjud `4` ta krossvord (`jdaCrossV1-0..3`) saqlanib qoladi (`34` ta krossvord). Shuningdek, ikki yo‘nalish bir katakdan boshlanadigan (`20` ta) holatlar, HTML belgilari (`>C=O`), kichik ekran katak o‘lchami va sinf filtrlari to‘g‘ri ishlanadi.
- **Chegaralar:** Neon bazasiga o‘zgartirish kiritilmaydi (faqat audio kitoblarning joriy sanoq holati o‘qib tekshiriladi); deploy yo‘q.

### 2.3 · 17.12.2026 · Antigravity · yakunlandi (30 ta sinf krossvordi Kimyo Arena ga ulandi — 148/148 test va build o‘tdi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tegilgan fayllar:**
  - `app/ilova/kurs/arenaKrossvordlar.js` (yangi — 9-sinf `12` ta, 10-sinf `18` ta, jami `30` ta krossvord, `419` ta so‘z)
  - `app/ilova/kurs/arenaOyinlar.js` (`SINF_KROSSVORDLAR` xavfsiz JSON inyeksiyasi, eski `0..3` krossvordlar `jdaCrossV1-0..3` progressi saqlangan holda `34` ta krossvord, `Hammasi / 9-sinf / 10-sinf / Umumiy` filtrlari, `20` ta qo‘sh boshlanishli katak uchun alohida eniga/bo‘yiga raqam nishonlari, `escC` HTML ekranlash (`>C=O`), kichik ekran katak o‘lchami chegarasi)
  - `app/ilova/kurs/IlovaArena.jsx` (Krossvord kartasi izohi `'34 ta krossvord'`)
  - `test/ilova-kurs-arena-krossvord.test.js` (yangi — 2 ta kengaytirilgan test: 30 ta krossvord, 419 ta so‘z, 0 to‘qnashuv, 20 ta qo‘sh boshlanish, 0 kirill, inline `<script>` V8 sintaksis va `books` 34/34 tekshiruvi)
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js test/qr-skaner.test.js test/telegram-yonaltirish.test.js test/xavfsizlik.test.js test/sitemap-seo.test.js` → **148/148 o‘tdi** (20 to‘plam, 0 xato, 0 o‘tkazib yuborilgan).
  - `npx --no-install eslint --rule "no-undef: error"` (4 ta fayl) → **0 xato**.
  - Kirill tekshiruvi (4 ta fayl) → **0 ta ortiqcha kirill harfi**.
  - Lokal `npm run build` → **`305/305` sahifa, `0` xato**.
  - Neon bazasidan `KursAudio` jonli (faqat o‘qish) nazorati: jami `52` ta faol bob (`7-sinf: 9`, `8-sinf: 11`, `9-sinf: 14`, `10-sinf: 18`, `294` ta diktor ovozi), barchasi hozircha `bepul = false`.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 148/148 avtomatik testlar, 34/34 krossvord 0 to‘qnashuv tekshiruvi, ESLint, kirill tekshiruvi, lokal `npm run build`, jonli audio sanoq tekshiruvi.
  - **Xato:** 0.
  - **Sinalmadi:** jonli brauzer va telefonda yangi krossvordlar to‘ri, zum va sinf filtrlarini vizual sinash (`K06`).
- **Keyingi qadam:** Foydalanuvchi tanloviga ko‘ra **2.4-qadam** (qaysi audio kitob boblarini `bepul = true` qilishni aniqlash) yoki **2.3 auditi** / **K06 yakuniy audit**. Baza o‘zgarmagan, deploy yo‘q.

### 2.1–2.3 Audit · 17.12.2026 · Antigravity · mustaqil chuqur audit (kod o‘zgartirilmadi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0, Neon PostgreSQL jonli tekshiruv + lokal `next start` port `3459`).
- **Tasdiqlangan qismlar (0 xato):**
  - Neon bazadagi `3 500` ta yangi `KursSavolBank` qatori (`40` ta `sinf` testi, noyob `darsRaqam = 1..10`): `badBank=0`, `badJson=0`, `badTogri=0`, `dupOpt=0`, `cyrBank=0`, `inactiveBank=0`. Pullik `45` ta `kurs` testi daxlsiz.
  - Kimyo Arena `30` ta sinf krossvordi (`419` ta so‘z): barcha `30` ta to‘r yaxlit bog‘langan (`disconnected=0`), noqonuniy yonma-yon tegish `0`, dublikat javob/savol `0`, kirill `0`, `20` ta qo‘sh boshlanishli katak va `>C=O` HTML ekranlash tasdiqlandi.
  - Lokal `next start` jonli nazorati: `/ilova`, `/ilova/{testlar,duel,reyting,profil,audio,kurs,qr/test123}`, `/robots.txt` (`Disallow: /ilova`), `/ilova-sw.js` (`Service-Worker-Allowed: /`), `/ilova/kurs/manifest.webmanifest` → barchasi `200`; himoyalangan API lar → `401`.
- **Aniqlangan kamchiliklar (`0` ta P0, `3` ta P1, `2` ta P2):**
  1. **[P1 — Unumdorlik] `lib/ilova-bepul.js:348` (`bepulDuelGuruhlariniYukle`) + `app/api/ilova/kurs/duel/route.js:705,855`:** har Duel lobby (`GET`) va xonaga qo‘shilishda (`POST qoshilish`) barcha `3 500` ta `KursSavolBank` qatori to‘liq JSON bilan tortiladi; `groupBy` (sanoq) va faqat tanlangan sinf bankini yuklashga o‘tkazish kerak.
  2. **[P1 — Anti-cheat taymer + Unumdorlik] `app/api/ilova/kurs/mashq/route.js:36-42,118-121`:** (a) dinamik `15/20` savollik testlarda `u.test?.vaqtDaqiqa` (`10` daq) ishlatilgani uchun `10`-daqiqadan keyin davom etayotgan urinish kaliti mashqda erta ochilishi mumkin (`urinishVaqtDaqiqaOl` kerak); (b) `testBirlashganSavollariMap` belgilangan bir nechta savol o‘rniga barcha `3 500` ta bank savolini o‘qiyapti (`id: { in: savolIds }` ga o‘tkazish kerak).
  3. **[P1 — Mobil UI 360px] `app/ilova/kurs/arenaOyinlar.js`:** `.cwx .badge` da `flex:none` va `.cwx .pack>div` da `min-width:0;flex:1` yo‘qligi sababli uzun 10-sinf nomlarida nishon siqilishi mumkin; `.cwx .tiny` da `flex:none;white-space:nowrap` yo‘q; `setCwFilter` da `scrollTo(0,0)` yetishmaydi.
  4. **[P2 — Masshtablash] `app/api/ilova/kurs/test/route.js:557`:** `avvalgiUrinishlar` `findMany` da `take` chegarasi yo‘q (`orderBy: desc, take: 80` bilan chegaralash maqsadga muvofiq).
  5. **[P2 — Kichik tozalik] `app/api/ilova/kurs/duel/route.js:4` va `app/api/ilova/kurs/holat/route.js:160`:** `duel/route.js:4` izohida eski `5 ta savol` matni qolgan; `holat/route.js:160` 1-bosqichda UI da ishlatilmaydigan `_count.urinishlar` ichki join’ini 40 ta test uchun hisoblamoqda.
- **Holat:** Kod va baza o‘zgartirilmadi, deploy yo‘q. Tuzatish uchun foydalanuvchi tasdig‘i kutilmoqda.

### 2.1–2.3 Audit Tuzatish · 17.12.2026 · Antigravity · yakunlandi (5/5 topilma yopildi — 150/150 test, ESLint va build o‘tdi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0).
- **Tuzatilgan fayllar:**
  - `lib/ilova-bepul.js` va `app/api/ilova/kurs/duel/route.js` (P1 #1 + P2 #5a: `bepulDuelGuruhlariniYukle` sukut bo‘yicha `kursSavolBank.groupBy` ishlatadi, `bepulDuelSavollariniYukleVaTanla` faqat tanlangan bitta sinf bankini yuklaydi; eski `5 ta savol` izohi `10 ta savol` ga yangilandi)
  - `app/api/ilova/kurs/mashq/route.js` (P1 #2: `urinishVaqtDaqiqaOl(u.test, u)` bilan 15/20 daqiqalik dinamik test taymeri moslashtirildi; `testBirlashganSavollariMap` belgilangan `savolIds` bo‘yicha indekslangan tanlovga o‘tkazildi)
  - `app/ilova/kurs/arenaOyinlar.js` (P1 #3: `.cwx .badge{flex:none}`, `.cwx .pack>div{min-width:0;flex:1}`, `.cwx .map .spread h2{min-width:0;font-size:15px;line-height:1.2}`, `.cwx .tiny{flex:none;white-space:nowrap}`, `.cwx .shelf{padding-top:12px}` va `setCwFilter` da `scrollTo(0,0)`)
  - `app/api/ilova/kurs/test/route.js` (P2 #4: `avvalgiUrinishlar` `orderBy: { urinishRaqami: 'desc' }, take: 80` bilan chegaralandi)
  - `app/api/ilova/kurs/holat/route.js` (P2 #5b: 1-bosqich `xomBepulTestlar` da foydalanilmaydigan `_count.urinishlar` ichki join’i olib tashlandi)
  - `test/ilova-kurs-dinamik-test-va-duel10.test.js` (+2 ta P1 regressiya testi) va `test/ilova-kurs-arena-krossvord.test.js` (mobil CSS + `scrollTo` tekshiruvi)
  - `docs/ILOVA-AGENTLAR-JURNALI.md`
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js test/qr-skaner.test.js test/telegram-yonaltirish.test.js test/xavfsizlik.test.js test/sitemap-seo.test.js` → **150/150 o‘tdi** (`0` xato, `0` o‘tkazib yuborilgan).
  - `npx --no-install eslint --rule "no-undef: error"` (8 ta fayl) → **0 xato**.
  - Kirill tekshiruvi (8 ta fayl) → **0 ta ortiqcha kirill harfi**.
  - Lokal `npm run build` → **`305/305` sahifa, `0` xato**.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 150/150 avtomatik testlar, ESLint, kirill tekshiruvi, lokal `npm run build`.
  - **Xato:** 0.
  - **Sinalmadi:** jonli telefonda 360px krossvordlar, dinamik test va 10 talik duelni vizual o‘ynab ko‘rish (`K06`).
- **Keyingi qadam:** Foydalanuvchi tanloviga ko‘ra **2.4-qadam** (audio kitoblardan qaysi boblarni `bepul = true` qilish) yoki **K06 yakuniy audit**. Baza o‘zgarmagan, deploy yo‘q.

### Keng Ko‘lamli Audit · 17.12.2026 · Antigravity · faqat o‘qish (kod va baza o‘zgartirilmadi)
- **Qamrov:** `151` ta `/ilova` + admin fayli, `124` ta butun loyiha sahifasi, `29` ta API route, `19` ta tashqi `fetch()`, `23` ta `$transaction`, to‘liq ESLint (`0` xato, `51` ogohlantirish — shundan `16` ta `no-unused-vars` + `1` ta `react-hooks/exhaustive-deps`), Prisma indekslari va jonli Neon DB (`unapplied migrations = 0`).
- **Natija (`0` ta P0 · `6` ta P1 · `6` ta P2 · `8` toifa P3/o‘lik kod):**
  - **P0:** `0` ta (Stage-1 sizish `0`, timeout’siz `fetch` `0`, buzilgan media `0`, yetim sahifa `0`, bazada yaroqsiz savol `0`).
  - **P1 (6 ta):** (1) `holat/route.js:137` va `reyting/route.js:64` da `40` ta sinf testi `10→9→8→7` aralash chiqmoqda (`sinf` bo‘yicha `orderBy` yo‘q); (2) `lib/ilova-kurs.js:375` (`reytingTartibla`) dinamik `10/15/20` testlarda `foiz` o‘rniga xom `ball` bo‘yicha tartiblaydi (`12/20 = 60%` > `10/10 = 100%`); (3) `useIlovaKursHolat.js:240` 1-bosqichda tashlab yuboriladigan `/api/ilova/kurs/reyting` ni har `yukla()` da chaqiradi + `kursTestReytinginiOl` da `take` siz `findMany`; (4) `app/api/admin/ilova-kurs/route.js:40` `5` va `9` savollik turkumlarni (`<10`) admin nashrida `400` bilan to‘sadi; (5) `IlovaReytingBolimi.jsx:192` da `setYuklanmoqda(true)` yo‘q (miltillash) va `joriyOrin` ko‘rinmaydi; (6) `IlovaAudioBolimi.jsx:236` JSON signed R2 URL o‘rniga `&stream=1` ishlatadi (APK Bearer `401` + Vercel 302 qatnovi).
  - **P2 (6 ta):** `7` ta himoyasiz `showModal()`, jonli duelda `Back` himoyasi yo‘q, `tolov/webhook` da `X-Robots-Tag` yo‘q, `holat` da `urinish`/`belgi` `take` siz, audio `siljit()` da `diktorSlug` yo‘q, `useIlovaVideoDrive.js:70` ref cleanup + Neon’da `IlovaSozlama` `null`.
  - **P3 / O‘lik kod:** yetim sahifa **`0` ta**; **`3` ta** ulanmagan kod fayli (`IlovaMaskot.jsx`, `IlovaDarsNode.jsx`, `lib/ilova-kirish-ovoz.js` — `808` qator); **`4` ta** ishlatilmaydigan rasm (`hero-kolba.png`, `molekula-emerald.png`, `organika-benzol.png`, `jda-atom.webp` — `459 KB`); **`5` ta** root’da untracked `AUDIT_HISOBOTI*.md` (`119 KB`); `16` ta `no-unused-vars`.
- **Holat:** Hech qanday fayl va baza o‘zgartirilmadi; foydalanuvchi qarori kutilmoqda. Deploy yo‘q.

### Keng Ko‘lamli Audit Tuzatish · 17.12.2026 · Antigravity · yakunlandi (P1 6/6 + P2 6/6 yopildi — 151/151 test, SQL CTE va build o‘tdi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Windows, Node v24.15.0, Neon PostgreSQL jonli tekshiruv).
- **Chegaralar:** Foydalanuvchi talabiga binoan o‘lik kod fayllari (`IlovaMaskot.jsx`, `IlovaDarsNode.jsx`, `lib/ilova-kirish-ovoz.js`), ortiqcha rasmlar va eski `AUDIT_HISOBOTI*.md` fayllariga **tegilmadi**. Neon bazasiga yozuv kiritilmadi; deploy yo‘q.
- **Tuzatilgan fayllar (`21` ta):**
  - **P1-1 (Sinf testlari tartibi):** `lib/ilova-bepul.js` (`bepulTestlarniTartibla`), `app/api/ilova/kurs/holat/route.js`, `app/api/ilova/kurs/reyting/route.js` (`orderBy: [{ sinf: 'asc' }, { tartib: 'asc' }, { createdAt: 'desc' }]` + deterministik saralash: `7→8→9→10` `1..10` → Abituriyent).
  - **P1-2 (10/15/20 adolatli reyting):** `lib/ilova-kurs.js` (`reytingTartibla` birinchi mezon `foiz DESC`, keyin `ball DESC`, keyin `sarflanganSoniya ASC`).
  - **P1-3 (1000+ unumdorlik):** `app/ilova/kurs/useIlovaKursHolat.js` (`!FAQAT_BEPUL` da fon `reyting` prefetch’ini to‘xtatish — har kirishda bekorchi API chaqiruvini yo‘qotish) va `lib/ilova-kurs-reyting.js` (`kursTestReytinginiOl(mukofotsiz: true)` uchun SQL CTE fast-path — ko‘pi bilan 6 qator).
  - **P1-4 (Admin `<10` turkum nashri):** `app/api/admin/ilova-kurs/route.js` (`testTayyorliginiTekshir` bepul dinamik `sinf`/`abituriyent` testlarda `bor >= 1` ruxsat beradi).
  - **P1-5 (1-bosqich Reyting UI):** `app/ilova/kurs/IlovaReytingBolimi.jsx` (`onChange` da `setYuklanmoqda(true)` + miltillashni yo‘qotish + `joriyOrin` va `jamiIshtirokchilar` ko‘rsatish).
  - **P1-6 + P2-5 (Audio R2 signed URL + `siljit` diktorSlug):** `app/ilova/kurs/IlovaAudioBolimi.jsx` (3 soatlik `manbaKeshRef` bilan JSON `GET /api/ilova/kurs/audio` prefetch + R2 signed URL, Bearer APK mosligi, `siljit()` da `diktorSlug` yuborish).
  - **P2-1 (`showModal` himoyasi, `7` ta fayl):** `IlovaArena.jsx`, `IlovaAuthEkrani.jsx`, `IlovaModallarQobiq.jsx`, `IlovaSavolShikoyati.jsx`, `IlovaMasalaNatijaKartasi.jsx`, `app/admin/ilova-kurs/AzolarMarkazi.jsx`, `app/admin/ilova-kurs/Tahlil.jsx`.
  - **P2-2 (Jonli duelda `Back` himoyasi):** `IlovaDuelBolimi.jsx` + `IlovaKursIlova.jsx` (`orqaga={s.registerBackInterceptor}`).
  - **P2-3, P2-4, P2-6:** `app/api/ilova/kurs/tolov/webhook/route.js` (`ILOVA_ROBOTS_SARLAVHA`), `app/api/ilova/kurs/holat/route.js` (`take: 2000` / `take: 1000`), `app/ilova/kurs/useIlovaVideoDrive.js` (cleanup ref ESLint ogohlantirishini yopish).
  - **Testlar:** `test/ilova-kurs-dinamik-test-va-duel10.test.js` (+1 ta kengaytirilgan regressiya testi).
- **Tekshiruv natijalari:**
  - `node --test test/ilova-kurs*.test.js test/qr-skaner.test.js test/telegram-yonaltirish.test.js test/xavfsizlik.test.js test/sitemap-seo.test.js` → **151/151 o‘tdi** (`0` xato).
  - Jonli Neon PostgreSQL CTE so‘rovi (`sinf-7-turkum-01`) → `0` xato, `_ok: true`.
  - ESLint (`--rule "no-undef: error"`, `21` ta fayl) → **0 xato** (`useIlovaVideoDrive` ref ogohlantirishi ham yopildi).
  - Kirill tekshiruvi (`20` ta fayl) → **0 ta** kutilmagan kirill.
  - Lokal `npm run build` → **`305/305` sahifa, `0` xato**.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** 151/151 test, jonli SQL CTE tekshiruvi, ESLint, kirill nazorati, lokal `npm run build`.
  - **Xato:** 0.
  - **Sinalmadi:** jonli telefonda R2 audio ijro, 1v1 duel `Back` tasdiq oynasi va 40 ta sinf testi reytingini real foydalanuvchi bilan sinash (`K06`).
- **Keyingi qadam:** **2.4-qadam** (audio kitoblardan qaysi boblarni `bepul = true` qilish) yoki **K06 yakuniy audit / E2E sinov ro‘yxati**. Deploy yo‘q.

### 2.4 · 17.12.2026 · Antigravity · boshlash (7–10-sinf barcha 52 ta audio bobni bepul ochish — foydalanuvchi tanlovi bilan)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar, Neon PostgreSQL (Prisma 5.22).
- **Maqsad:** Foydalanuvchi ruxsati bilan 7–10-sinf audio kitoblaridagi barcha faol `KursAudio` boblarini (`bepul = true`) ochish va `/api/ilova/kurs/holat` uchun ildiz tuguni hamda `7→8→9→10` tartiblashini jonli bazada tekshirish.
- **Chegaralar:** Pullik kurslar, pullik `45` ta `kurs` testi, videolar, PDF va masalalarga tegilmaydi; deploy yo‘q.

### 2.4 · 17.12.2026 · Antigravity · yakunlandi (52 ta faol 7–10-sinf audio bob bepul ochildi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar, Neon PostgreSQL (Prisma 5.22).
- **Bazadagi natijalar (jonli tekshiruv bilan tasdiqlangan):**
  - `prisma.kursAudio.updateMany({ where: { holat: 'faol', bepul: false, kurs: { faol: true, turkumTuri: 'audio' } }, data: { bepul: true } })` → **`52` ta bob** yangilandi (`manbasiz bob: 0`).
  - **Kitoblar kesimi:** `7-sinf audio kitobi` (`9` bob, `54` ovoz), `8-sinf audio kitobi` (`11` bob, `66` ovoz), `9-sinf audio kitobi` (`14` bob, `84` ovoz), `10-sinf audio kitobi` (`18` bob, `90` ovoz) — jami **`52` bob, `294` diktor ovozi**.
  - Ildiz tuguni (`audio-kitoblar`, `cmx4t369b0008a9g1zp3yofhy`) faol; `7→8→9→10` tartiblash tekshirildi (`7-sinf #1` dan `10-sinf #18` gacha).
  - Pullik **`45` ta `kurs` testi**, **`40` ta bepul `sinf` testi** va **`5 300` ta savol banki** daxlsiz qoldi.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** jonli Neon yangilash (`52/52`), manba/ovoz nazorati, `7→8→9→10` tartiblash va daxlsizlik tekshiruvi.
  - **Xato:** 0.
  - **Sinalmadi:** jonli brauzer va telefonda audio pleyer + diktor almashtirish (`K06`).
- **Keyingi qadam:** **2-bosqich 100% yakunlandi.** Foydalanuvchi ruxsati bilan **K06 — yakuniy to‘liq tekshiruv** (toza testlar, build, jonli `next start` smoke va real qurilma E2E nazorat ro‘yxati). Deploy (`K07`) yo‘q.

### K06 · 17.12.2026 · Antigravity · boshlash (Yakuniy relizoldi to‘liq tekshiruv)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Next.js 16.4.6, Prisma 5.22, Neon PostgreSQL).
- **Maqsad:** `K07` (commit / deploy) dan oldin to‘liq yakuniy nazorat o‘tkazish:
  1. Barcha repozitoriy testlari (`test/*.test.js`) va o‘zgartirilgan/yangi barcha JS/JSX fayllarda ESLint (`--rule "no-undef: error"`).
  2. Toza lokal production build (`npm run build`).
  3. Vaqtinchalik jonli `next start` serverida `/ilova` marshrutlari, PWA (`manifest.webmanifest`, `ilova-sw.js`, `ornatish-qr.svg`), `robots.txt` / `sitemap.xml` va 1-bosqich API izolyatsiyasi smoke tekshiruvi.
  4. Jonli Neon PostgreSQL yaxlitlik snapshot’i (`40` bepul `sinf` testi, `3 500` savol, `52` bepul audio bob / `294` ovoz, `45` pullik `kurs` testi / `1 800` savol, `0` qo‘llanmagan migratsiya).
  5. `git status` tozalik nazorati va foydalanuvchi uchun real qurilma / Telegram / QR / Duel / Arena / Audio E2E tekshiruv ro‘yxati.
- **Chegaralar:** Kodga va bazaga o‘zgartirish kiritilmaydi (faqat haqiqiy xato topilsa xabar beriladi); `git commit`, `git push` va deploy qilinmaydi.

### K06 · 17.12.2026 · Antigravity · yakunlandi (Relizoldi to‘liq tekshiruv 100% o‘tdi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Next.js 16.4.6 Turbopack, Prisma 5.22, Neon PostgreSQL).
- **Tekshiruv dalillari:**
  1. **Butun repozitoriy testlari (`test/*.test.js`):** **`594 / 594` test (`81` suite) o‘tdi**, `0` xato, `0` skipped (`21.2s`).
  2. **ESLint (`--rule "no-undef: error"`):** barcha **`108` ta** o‘zgartirilgan/yangi JS/JSX faylda **`0` xato** (faqat 32 ta standart `@next/next/no-img-element` va 1 ta `public/ilova-sw.js` ignore ogohlantirishi).
  3. **Toza production build (`npm run build`):** `prisma generate` + `next build` **`305 / 305` sahifa**, `0` xato (`5.2s` compile, `4.3s` static gen).
  4. **Jonli `next start` smoke (`127.0.0.1:3461`):** **`36 / 36` tekshiruv o‘tdi (`0` xato)**:
     - SSR `200` + hydration xatosiz: `/`, `/ilova`, `/ilova/{testlar,duel,reyting,profil,audio,kurs}`, `/ilova/qr/test123`, `/ilova/kurs/qr/test123`; barcha ilova sahifalarida `/ilova/kurs/manifest.webmanifest` havolasi bor.
     - SEO/PWA: `/robots.txt` (`Disallow: /ilova`), `/sitemap.xml` (`0` ta `/ilova` URL), `/ilova/kurs/manifest.webmanifest` (`id: '/ilova/kurs'`, `start_url: '/ilova'`, `scope: '/ilova'`), `/ilova-sw.js` (`Service-Worker-Allowed: /`, `no-cache, no-store, must-revalidate`), `/ilova/kurs/ornatish-qr.svg` (`200`, valid SVG).
     - 1-bosqich mehmon API izolyatsiyasi: `GET /api/ilova/kurs/holat` (`200`, `authenticated: false`, `faolKurslar: []`, `tolovKartaRaqam: null`, `X-Robots-Tag: noindex, nofollow`); `GET` himoyalangan 8 ta endpoint (`duel`, `reyting`, `audio`, `mashq`, `video`, `qollanma`, `masala`, `tolov`) → `401 + noindex`; `POST` himoyalangan 4 ta endpoint (`test`, `sinov`, `push`, `savol-shikoyati`) → `401 + noindex`; `POST /api/ilova/kurs/tolov/webhook` → `503 + noindex`.
  5. **Jonli Neon PostgreSQL yaxlitlik snapshot’i:**
     - `19` ta kurs (`quiz-testlar` va `audio-kitoblar` ildizlari faol), `85` ta test (`40` faol `sinf` testi `7-sinf #1 .. 10-sinf #10` tartibida + `45` faol pullik `kurs` testi daxlsiz).
     - `5 300` faol savol banki (`0` nofaol): `3 500` bepul `sinf` (`7-sinf: 500`, `8-sinf: 1 000`, `9-sinf: 1 000`, `10-sinf: 1 000`) + `1 800` pullik `kurs` savoli daxlsiz.
     - `52` ta faol bepul audio bob (`294` diktor ovozi, `0` manbasiz bob): `7-sinf: 9/54`, `8-sinf: 11/66`, `9-sinf: 14/84`, `10-sinf: 18/90`.
     - `lib/ilova-kurs-reyting.js` SQL CTE fast-path jonli Neon’da tekshirildi (`_ok: true`); `50/50` migratsiya qo‘llangan (`0` qolib ketgan migratsiya).
  6. **Git tozalik nazorati:** loyihada vaqtinchalik/scratch fayl yo‘q. Eslatma (`K07` commit oldidan): ildizdagi avvalgi audit davridan qolgan 5 ta untracked markdown fayl (`AUDIT_HISOBOTI.md`, `AUDIT_HISOBOTI_V2.md`, `AUDIT_HISOBOTI_V3.md`, `AUDIT_HISOBOTI_V4.md`, `TUZATISH_HISOBOTI_V4.md`) foydalanuvchi qaroriga ko‘ra commit’ga qo‘shiladi yoki tashlab ketiladi.
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** `594/594` test, `108` faylda ESLint (`0` xato), `305/305` clean `npm run build`, `36/36` jonli `next start` SSR/API/PWA smoke, jonli Neon DB yaxlitlik + SQL CTE + migratsiyalar (`50/50`).
  - **Xato:** `0`.
  - **Sinalmadi (real qurilma / tashqi servis talab qiladi):** Telegram bot login + desktop QR login, telefon/iOS Safari’da R2 audio ijro + diktor almashtirish, real 2 foydalanuvchi bilan 10 savollik 1v1 Duel va `Back` himoyasi, real qurilmada PWA o‘rnatish/yangilash (`K07` dan keyin yoki staging/production’da foydalanuvchi E2E ro‘yxati bo‘yicha).
- **Keyingi qadam:** **K07 (`git commit` / `git push` / deploy)** — faqat foydalanuvchi aniq ruxsat bergandan keyin. Hozircha deploy qilinmadi.

### K06.2 · 17.12.2026 · Antigravity · boshlash (Chuqur audit: 3 ta P1 + 5 ta P2 tuzatish)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Next.js 16.4.6, Prisma 5.22, Neon PostgreSQL).
- **Maqsad:** Chuqur yakuniy auditda aniqlangan 8 ta muammoni tuzatish: `P1-1` (`IlovaKursIlova` `ilovaFetch`), `P1-2` (`bepulOchiqTestlarniAjrat` `quiz` katalogi fast-path — har `saqlash`da 4 ta ortiqcha DB so‘rovini yo‘qotish), `P1-3` (audio `yop()` paytida kechikkan fetch pleyerni qayta ochmasligi), `P2-1` (duel `navbat` oynasi `180s`), `P2-2` (audio `pagehide` `keepalive: true`), `P2-3` (`IlovaDuelNatijaEkrani` `duel.xpXabar`), `P2-4` (yopiq kalitda `null === null` himoyasi), `P2-5` (mobil Telegram WebView `?tg=profil`/`?tg=kirish` qaytish ekrani).
- **Chegaralar:** O‘lik kodlarga tegilmaydi, bazaga o‘zgartirish kiritilmaydi, deploy (`K07`) qilinmaydi.

### K06.2 · 17.12.2026 · Antigravity · yakunlandi (Chuqur auditning 3 ta P1 + 5 ta P2 muammosi to‘liq tuzatildi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Next.js 16.4.6, Prisma 5.22).
- **Kiritilgan o‘zgarishlar (9 ta asosiy + 1 ta test fayli):**
  - **P1-1 (`IlovaKursIlova.jsx`):** `testBoshlash` raw `fetch()` dan `ilovaFetch(..., { timeoutMs: 25000 })` ga o‘tkazildi.
  - **P1-2 (`lib/ilova-bepul.js`, `test/route.js`, `holat/route.js`, `mashq/route.js`, `reyting/route.js`):** `turkumTuri === 'quiz' && ketmaKet === false` sinf/abituriyent testlari uchun `bepulOchiqTestlarniAjrat` 4 ta ortiqcha DB so‘rovini (`Kurs`, `KursVideo`, `KursQollanma`, `KursMasalaToplam`) o‘tkazib yuboradi; nazariy/pullik kurs testlarida xavfsizlik tekshiruvi to‘liq saqlanadi.
  - **P1-3 + P2-2 (`IlovaAudioBolimi.jsx`):** `yop()`, unmount va `!faolBob` tozalashida `yuklashTartibRef.current += 1` qo‘shildi (kechikkan fetch yopilgan pleyerni qayta ochmaydi); `pagehide` progress sinxronlashiga `keepalive: true` qo‘shildi.
  - **P2-1 (`app/api/ilova/kurs/duel/route.js`):** `navbat` qidiruv oynasi `45s` dan `180s` ga kengaytirildi.
  - **P2-3 + P2-4 (`IlovaDuelJangEkrani.jsx`):** `duel.xpXabar` server sababini chiqarish va `kalitYopiq` (`!t.togriId`) holatida `null === null` → `To‘g‘ri ✓` xatosini bartaraf etish.
  - **P2-5 (`IlovaKursIlova.jsx`):** mobil Telegram WebView’dan `?tg=profil` / `?tg=kirish` bilan qaytganda maxsus «Avvalgi oynaga qayting» ekrani ochilishi tiklandi.
  - **Regressiya testi:** `test/ilova-kurs-dinamik-test-va-duel10.test.js` (+1 ta kengaytirilgan test).
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** `595 / 595` test (`81` suite, `0` xato), 9 faylda ESLint (`0` xato), toza `npm run build` (`305 / 305` sahifa, `0` xato), jonli `next start` smoke (`36 / 36`, `0` xato).
  - **Xato:** `0`.
  - **Sinalmadi:** real telefon / Telegram / iOS Safari / 2 akkauntli duel E2E (`K07` dan oldin lokal `npm run start` da yoki deploy’dan keyin).
- **Keyingi qadam:** **K07 (`git commit` / `git push` / deploy)** — faqat foydalanuvchi ruxsatidan keyin. Deploy qilinmadi.

### K06.3 · 17.12.2026 · Antigravity · boshlash (Qayta chuqur audit: 2 ta P1 + 5 ta P2 tuzatish)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Next.js 16.4.6, Prisma 5.22, Neon PostgreSQL).
- **Maqsad:** Qayta chuqur auditda aniqlangan 7 ta muammoni tuzatish: `P1-1` (Admin `savol-bank` server tomonda sahifalash/limit/qidiruv — 3.12 MB → <120 KB), `P1-2` (Audio `onError` da `manbaKeshRef` tozalash + `keshsiz` qayta yuklash), `P2-1` (`IlovaMashqEkrani` `!s` himoyasi va barcha parallel `xato_hal` so‘rovlarini kutish), `P2-2` (Audio seek slider `diktorSlug`), `P2-3` (`IlovaTestEkrani` `showModal` himoyasi), `P2-4` (`savol-shikoyati` `turkumTuri: true`), `P2-5` (Admin `test/[id]` bank savollari bo‘yicha aniq `savolStat`).
- **Chegaralar:** O‘lik kodlarga tegilmaydi, bazaga o‘zgartirish kiritilmaydi, deploy (`K07`) qilinmaydi.

### K06.3 · 17.12.2026 · Antigravity · yakunlandi (Qayta chuqur audit: 2 ta P1 + 5 ta P2 to‘liq tuzatildi)
- **Muhit:** `main` (`711a2f0`) + mahalliy ishchi o‘zgarishlar (Next.js 16.4.6, Prisma 5.22).
- **Kiritilgan o‘zgarishlar (7 ta asosiy + 1 ta test fayli):**
  - **P1-1 (`app/api/admin/ilova-kurs/savol-bank/route.js`, `Bosqich2AdminBolimi.jsx`):** server tomonda sahifalash (`page`, `limit <= 200`, sukut `100` / UI `60`), `kursId` va `q` qidiruvi hamda `jami` / `sahifalar` qaytarish qo‘shildi (`3.12 MB` cheksiz javob `< 120 KB` ga tushirildi — Vercel `4.5 MB` limitidan to‘liq himoyalangan).
  - **P1-2 + P2-2 (`IlovaAudioBolimi.jsx`):** `onError` da `manbaKeshRef` dan buzuq signed URL o‘chiriladi, «Qayta yuklash» `keshsiz: true` bilan yangi R2 havola oladi; seek slider (`onPointerUp`/`onKeyUp`) da `diktorSlug` yuboriladi.
  - **P2-1 (`IlovaMashqEkrani.jsx`):** `savollar.length === 0 || !s` va indeks chegaralash himoyasi qo‘shildi; barcha parallel `xato_hal` so‘rovlari `Set` da kuzatilib, ham yakunlashda, ham «Orqaga» bosilganda `Promise.allSettled` bilan kutiladi.
  - **P2-3 (`IlovaTestEkrani.jsx`):** katta rasm `<dialog>.showModal()` `try/catch` bilan himoyalandi.
  - **P2-4 (`app/api/ilova/kurs/savol-shikoyati/route.js`):** `kurs.select` ga `turkumTuri: true` qo‘shildi (4 ta ortiqcha DB so‘rovi tejaldi).
  - **P2-5 (`app/api/admin/ilova-kurs/test/[id]/route.js`):** bankli (40 ta sinf va pullik) testlar uchun `KursSavolBank` dan `savolTartibi` kesimida aniq `savolStat` hisoblash qo‘shildi.
  - **Regressiya testi:** `test/ilova-kurs-dinamik-test-va-duel10.test.js` (+1 ta kengaytirilgan test).
- **O‘tdi / xato / sinalmadi:**
  - **O‘tdi:** `596 / 596` test (`81` suite, `0` xato), 7 faylda ESLint (`0` xato), toza `npm run build` (`305 / 305` sahifa, `0` xato), jonli `next start` smoke (`36 / 36`, `0` xato).
  - **Xato:** `0`.
  - **Sinalmadi:** real telefon / Telegram / iOS Safari / 2 akkauntli duel E2E (`K07` dan oldin lokal `npm run start` da yoki deploy’dan keyin).
- **Keyingi qadam:** **K07 (`git commit` / `git push` / deploy)** — faqat foydalanuvchi aniq ruxsatidan keyin. Deploy qilinmadi.


---

### 2026-12-17 03:02 (+05:00) — Backend Core · Bosqich 2.5 (BOSHLANDI): Arena LP (Liga Points) tizimi + Elementlar 2048 algoritm va backend mustahkamlash

- **Foydalanuvchi tasdig‘i:**
  1. `stuck()` mexanizmi saqlanadi (yumshoq o‘yin), lekin LP samaradorligi va takroriy anti-farm qoidalarida inobatga olinadi.
  2. **Arena LP (Liga Points)** butun Arena o‘yinlar tizimi uchun (`2048`, `pazl`, `redox`, `krossvord`, `sirli-element`), qadrli `1 LP` dan boshlanadi, kelajakdagi ligalar uchun tayyor va foydalanuvchi **Profil** sahifasida ham ko‘rsatiladi.
  3. Dizayner yasagan Elementlar 2048 ko‘rinishi saqlanadi; M2, M3, M4, M5 matematik/algoritmik xatolari tuzatiladi; deterministik server replay anti-cheat + bulut saqlash ulanadi.
- **Holat:** Boshlandi. Deploy qilinmaydi.

### 2026-12-17 03:13 (+05:00) — Backend Core · Bosqich 2.5 (YAKUNLANDI): Arena LP (Liga Points) + Elementlar 2048 algoritm va server-replay backend

- **Bajarilgan ishlar:**
  1. **Prisma sxema va Neon migratsiya (`51/51` qo‘llandi):** `prisma/schema.prisma` + `prisma/migrations/20261217030500_ilova_arena_lp_va_2048/migration.sql` — 3 ta yangi jadval yaratildi:
     - `IlovaArenaProfil` (`jamiLp`, `mavsumLp`, `mavsumKod`, `ligaKod`, `kunlikLp`, `kunlikSana`)
     - `IlovaArena2048` (`sessiyaId`, `seed`, `engYuqoriBall`, `engYuqoriElement`, `engYuqoriBosqich`, `engKamYurishOg`, `joriyHolat`, `shubahliUrinish`)
     - `IlovaArenaLpJurnal` (`oyin`, `sabab`, `miqdor`, `mavsumKod`, `noyobKalit @unique`, `meta`)
  2. **2048 deterministik dvigateli (`lib/ilova-2048.js`) va `app/ilova/kurs/arenaOyinlar.js` algoritm tuzatishlari:**
     - **M2:** Quyi kataklarni bosqich oshganda nomonoton `(n-1)%4` o‘rniga qat’iy monoton `promoteTile2048` ga o‘tkazildi.
     - **M3:** 20-bosqich (`Og = 118`) balli `20 480` (`Fl = 19 456` dan yuqori) + `20 000` yakuniy davra bonusi, `Lv (116)` tekin tushishi yopildi (`max = b+1`).
     - **M4:** `mixLake()` da `prev = null` (cheksiz tekin aralashtirish yopildi), bosqich ochilganda `prev = null` (undo orqali qayta LP olish yopildi), statless `prng2048(seed, nonce)` (RNG-scumming yopildi).
     - **M5:** `asPoints` ga `B → mlrd` qo‘shildi, kirish ekranidagi ball/rekord formatlandi.
  3. **Umumiy Arena LP yadrosi va API (`lib/ilova-arena-lp.js`, `app/api/ilova/kurs/arena-2048/route.js`, `app/api/ilova/kurs/arena-lp/route.js`, `app/api/ilova/kurs/holat/route.js`):**
     - Qadrli `1 LP` iqtisodiyoti: 2048 har bosqich `1 LP`, `Og (118)` `5 LP` (`stuck` siz) / `3 LP` (`stuck` bilan), takroriy o‘yinda `stuck === 0` sharti + `10 LP / kun` umumiy chegara.
     - Qolgan 4 ta o‘yin (`pazl` 50 ta, `redox` 9 ta, `krossvord` 34 ta, `sirli-element` 32 ta): har noyob yutuqqa `1 LP` (`noyobKalit` idempotentlik + daqiqalik `10` so‘rov cheklovi).
     - Kelajakdagi Ligalar darajalari tayyor: `Bronza (0+)`, `Kumush (25+)`, `Oltin (75+)`, `Platina (175+)`, `Olmos (350+)`.
     - Kurs `XP` tizimiga umuman aralashtirilmadi.
  4. **UI integratsiya (dizayner ko‘rinishi saqlangan):**
     - `app/ilova/kurs/IlovaArena.jsx` + `IlovaArena.module.css` + `arenaOyinlar.js`: `postMessage` orqali server-replay sinxronizatsiya, bulutda saqlash, Arena sarlavhasida `LP · Liga` tugmasi, Natijalarda **Arena LP Top-10**.
     - `app/ilova/kurs/IlovaProfilBolimi.jsx` + `IlovaKursIlova.jsx`: Profil hero kartasiga **Arena LP + Liga** ko‘rsatkichi qo‘shildi.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `node --test test/ilova-arena-lp-va-2048.test.js` → **`10/10`** (shu jumladan 220-qadamli klient-server bit-for-bit moslik testi).
  - **O‘tdi:** `npm test` → **`574/574` test (`82` suite, `0` fail)**.
  - **O‘tdi:** `npx eslint` (9 ta fayl) → **`0` errors** (3 ta oldindan mavjud `<img>` warning).
  - **O‘tdi:** `npm run build` → **`305/305` sahifa, `0` xato** (`/api/ilova/kurs/arena-2048` va `/api/ilova/kurs/arena-lp` dinamik marshrut sifatida yig‘ildi).
  - **O‘tdi:** `npx prisma migrate deploy` → `51/51` migratsiya Neon PostgreSQL da faol.
  - **Sinalmadi:** Haqiqiy brauzerda qo‘lda vizual o‘ynab ko‘rish (keyingi qadamda siz bilan yoki alohida ko‘rish mumkin).
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.

### 2026-12-17 10:47 (+05:00) — Backend Core · Bosqich 2.5.1 (AUDIT + TUZATISH YAKUNLANDI): Arena LP va 2048 bo‘yicha 9/9 audit topilmasi (3 P1 + 6 P2) yopildi

- **Tuzatilgan topilmalar:**
  1. **P1-1 (`arenaOyinlar.js`):** `lakePendingBatch` joriy qilindi — tarmoq uzilishi yoki `429` da yuborilmagan yurishlar yo‘qolmaydi, navbat boshiga qaytarilib `2.6s` dan keyin qayta sinxronlanadi.
  2. **P1-2 (`arenaOyinlar.js`, `IlovaArena.jsx`):** `lakeQueue` `arenaStorage.jdaJourney2Queue` da saqlanadi; o‘yin yopilganda (`finishArena` / `<dialog onCancel>`) `keepalive: true` bilan oxirgi yurishlar serverga yuboriladi va faqat `ok: true` bo‘lganda navbat tozalanadi.
  3. **P1-3 (`arenaOyinlar.js`):** `startLakeGame()` timeouti `3500ms` ga uzaytirildi, `reqId` va `alreadyPlaying` tekshiruvi qo‘shildi — sekin internetda kechikkan javob o‘ynalayotgan doskani qayta boshlamaydi.
  4. **P2-1 (`lib/ilova-arena-lp.js`, `arena-lp/route.js`, `arena-2048/route.js`):** Yagona `ARENA_ADMIN_ROLLAR = ['admin', 'superadmin', 'moderator']` bevosita SQL `where.user.role.notIn` da qo‘llandi.
  5. **P2-2 (`arena-lp/route.js`):** In-memory `lpRateMap` olib tashlanib, mavjud `(userId, yaratilganAt)` indeksi orqali 100% DB-asosli distributed rate-limitga o‘tkazildi (`0` RAM sizish).
  6. **P2-3 (`lib/ilova-arena-lp.js`):** `arenaLpQosh` da `upsert` + atomik `jamiLp: { increment }` qo‘llanib, parallel birinchi so‘rovlardagi `P2002` poygasi yopildi.
  7. **P2-4 (`lib/ilova-2048.js`):** `MIN_YURISH_VAQT_MS` `110 ms` → `45 ms` qilindi (tez klaviatura o‘yinchilarida yolg‘on `429` yo‘q).
  8. **P2-5 (`arenaOyinlar.js`):** `Natijalar` oynasiga **Elementlar 2048 Top-10** kartasi qo‘shildi va yorug‘ rejim (`body.sun`) uchun kontrastli ranglar moslandi.
  9. **P2-6 (`arena-2048/route.js`):** `0`-yurishli yangi sessiyada `< 1500 ms` ichida qayta `boshlash` spam so‘rovlari `429` bilan cheklandi.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `node --test test/ilova-arena-lp-va-2048.test.js` → **`11/11`** (P2-1, P2-2, P2-4, P2-6 regressiyalari va 220-qadamli bit-for-bit moslik).
  - **O‘tdi:** `npm test` → **`575/575` test (`82` suite, `0` fail)**.
  - **O‘tdi:** `npx eslint` (6 ta o‘zgartirilgan fayl) → **`0` errors, `0` warnings**.
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato** *(eslatma: Windows da ishlayotgan fon jarayoni `query_engine-windows.dll.node` ni band qilgani uchun `prisma generate` qayta yozmadi; sxema o‘zgarmagan, Prisma Client dolzarb)*.
  - **Sinalmadi:** Haqiqiy brauzerda qo‘lda vizual o‘ynab ko‘rish.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.

### 2026-12-17 11:02 (+05:00) — Backend Core · Bosqich 2.6 (YAKUNLANDI): Kimyoviy krossvord (34 ta krossvord) chuqur audit + server verifikatsiyasi + UX tuzatishlari

- **Tuzatilgan ishlar (15/15 topilma):**
  1. **4 ta savoldagi javob oshkorligi (`app/ilova/kurs/arenaKrossvordlar.js`):** 10-sinf #3 (`OKTAN`), #7 (`VINILXLORID`), #8 (`STIROL`), #9 (`KOKS`) savollari qayta yozildi (`0` ta oshkorlik).
  2. **Server javob verifikatsiyasi va bulut sinxronizatsiyasi (`lib/ilova-krossvord.js`, `app/api/ilova/kurs/arena-krossvord/route.js`, `app/api/ilova/kurs/arena-lp/route.js`):**
     - Barcha 34 ta krossvord (`0..33`, 448 ta so‘z) etalon javoblari serverda tekshiriladi (`hints <= 3`, barcha so‘zlar 100% mos bo‘lgandagina `+1 LP` beriladi).
     - `/api/ilova/kurs/arena-lp` da to‘g‘ridan-to‘g‘ri `oyin: 'krossvord'` orqali LP olish yopildi (`400`).
     - `GET /api/ilova/kurs/arena-krossvord` `IlovaArenaLpJurnal` dan foydalanuvchining yechilgan krossvordlarini (`yechilganlar`) qaytarib, qurilmalararo sinxronlaydi.
     - DB-asosli `6` ta/daqiqa cheklov (`429`) ulandi; dublikat qayta topshirish limitni sarflamaydi.
  3. **Dvigatel, klaviatura va mobil UX (`app/ilova/kurs/arenaOyinlar.js`, `app/ilova/kurs/IlovaArena.jsx`):**
     - `letter(k)`: to‘lgan so‘zda qayta yozganda kursor keyingi qulflanmagan katakka siljiydi.
     - 12–15 harfli uzun so‘zlar (`GALVANOPLASTIKA` va b.) uchun `.answer.long` mobil moslashuvi qo‘shildi.
     - Kompyuter klaviaturasida `ArrowLeft/Right/Up/Down` va `Enter` navigatsiyasi qo‘shildi.
     - `openBook(k)`: `data.hints` (`0..3`) va `data.locked.length <= 3` tekshiruvi qo‘shildi; `data.done` qayta ochilganda `cwWin(true)` orqali ortiqcha server POST yuborilmaydi.
     - `drawC()`: `parseFloat(maxHeight)` `NaN` va `$('.mesh .hot')` `null` himoyalari qo‘shildi.
     - `checkC()`: avval joriy faol so‘zdagi xato tekshiriladi, keyin qolgan doska.
     - `library()`: `Kimyo olami` posteri `localRead('arenaBook0')` bulut holatini ham aks ettiradi.
     - `cwWin()`: server tasdig‘idan so‘ng `#cwLpNote` da jonli `+1 LP qo‘shildi!` ko‘rinadi.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `node --test test/ilova-arena-krossvord.test.js` → **`5/5`** (34 ta krossvord klient-server 100% mosligi, 4 ta savol tozaligi, server verifikatsiya, bulut sinxronizatsiya va `429` cheklov).
  - **O‘tdi:** `npm test` → **`580/580` test (`84` suite, `0` fail)**.
  - **O‘tdi:** `npx eslint` (5 ta fayl) → **`0` errors, `0` warnings**.
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato** (`/api/ilova/kurs/arena-krossvord` dinamik marshrut sifatida yig‘ildi).
  - **Sinalmadi:** Haqiqiy brauzerda qo‘lda vizual o‘ynab ko‘rish.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.

### 2026-12-17 12:34 (+05:00) — Backend Core · Bosqich 2.7 (YAKUNLANDI): RedOX Arena — 300 ta tenglamali Neon DB bazasi, 2-bosqichli server verifikatsiyasi va yangi dizayn

- **Bajarilgan ishlar:**
  1. **Prisma sxema, migratsiya (`53/53`) va Neon DB yuklash (`IlovaArenaRedox`):**
     - Foydalanuvchi taqdim etgan `300` ta RedOX tenglamasi to‘liq matematik tekshiruvdan o‘tkazildi (`300/300` atom balansi, `EKUB = 1`, `nullspace = 1`, `0` dublikat; 1-darajadagi `#58 BaO2 -> disprop` va `#75 Cu2O+Cu2S -> molekulalararo` aniqlashtirildi).
     - Neon PostgreSQL ga barcha `300` ta faol tenglama yuklandi (`Oddiy: 75`, `O‘rta: 105`, `Murakkab: 120`; `molekulalararo: 166`, `ichki: 44`, `disprop: 46`, `sinprop: 44`).
  2. **Server verifikatori va API (`lib/ilova-redox.js`, `app/api/ilova/kurs/arena-redox/route.js`, `app/api/ilova/kurs/arena-lp/route.js`):**
     - Kompleks `[...]` va `(...)` qavsli formula parseri (`K4[Fe(CN)6]`, `Na2[Zn(OH)4]`, `K3[Cr(OH)6]`).
     - Javoblar (`answer`, `oksidlovchi`, `qaytaruvchi`, `turi`) klientga umuman yuborilmaydi.
     - Avtomatik yechilmagan tenglama tanlash (`action: 'keyingi'`), 1-bosqich stexiometrik balans + `EKUB = 1` tekshiruvi (`Reaksiya tenglashmagan.`), 2-bosqich RedOX tahlil tekshiruvi (`Tahlil noto‘g‘ri, qayta tekshiring.`).
     - Har bir noyob tenglama uchun `+1 LP` (`noyobKalit = userId:redox:r<tartib>`, `12` ta/daqiqa DB rate-limit); `/api/ilova/kurs/arena-lp` da to‘g‘ridan-to‘g‘ri `redox` yopildi (`400`).
  3. **Yangi RedOX Arena UI (`app/ilova/kurs/arenaOyinlar.js`, `app/ilova/kurs/IlovaArena.jsx`):**
     - `Atomlar hisobi` va `Reaksiyalar ro‘yxati` to‘liq olib tashlandi.
     - Kirish kartasi: `RedOX Arena` sarlavhasi + `( i )` qoida tugmasi + cheksiz yechilganlar hisobi.
     - 1-bosqich (markazlashgan, 2–3 xonali koeffitsiyentlar qo‘llovi) va 2-bosqich (qora qutisiz sof shisha chiplar: `Oksidlovchi`, `Qaytaruvchi`, `Reaksiya turi`) + `+1 LP` g‘alaba oynasi (`Keyingisiga o‘tasizmi?`).
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `node --test test/ilova-arena-redox.test.js` → **`6/6`** (kompleks qavslar, `EKUB=1`, javob sizmasligi, 2-bosqich aylanib o‘tish himoyasi, `+1 LP` va dublikat).
  - **O‘tdi:** `npm test` → **`586/586` test (`86` suite, `0` fail)**.
  - **O‘tdi:** `npx eslint` (6 ta fayl) → **`0` errors, `0` warnings**.
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato** (`/api/ilova/kurs/arena-redox` yig‘ildi).
  - **O‘tdi:** Neon DB `IlovaArenaRedox`: `300/300` faol tenglama.
  - **Sinalmadi:** Haqiqiy brauzerda qo‘lda jonli o‘ynab ko‘rish.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.

### 2026-12-17 13:06 (+05:00) — Backend Core · Bosqich 2.7.1 (YAKUNLANDI): RedOX Arena qayta audit tuzatishlari (11/11) + Elementlar 2048 noutbuk 2-barmoq touchpad

- **Tuzatilgan ishlar:**
  1. **Elementlar 2048 noutbuk boshqaruvi (`app/ilova/kurs/arenaOyinlar.js`, `app/ilova/kurs/IlovaArena.module.css`):**
     - Touchpad 2 barmoq surish (`wheel`, `{ passive: false }`) ulandi: tepa/past/chap/o‘ng surilganda inertsiyadan ketma-ket siljib ketmasdan bitta aniq yurish qiladi, pinch-zoom (`Ctrl`) e’tiborsiz qoldiriladi.
     - `overscroll-behavior: none` qo‘shilib, 2 barmoq yon surishda brauzer orqaga chiqib ketishi to‘sildi; `WASD` klaviatura qo‘llovi ulandi.
  2. **RedOX Arena qayta audit tuzatishlari (`11/11`):**
     - `icon('reset', 20)` → `icon('retry', 20)` (konsoldagi SVG `<path d="undefined">` xatosi `0` ga tushdi, Tozalash tugmasi tiklandi).
     - Pastki `Qaytarish` va `Tozalash` tugmalari `46×46px` `.round` ko‘rinishiga keltirildi.
     - Eski CSS’dagi numpad `0`/`⌫` o‘rin almashishi bekor qilinib, `"Keyingi"` `.nextcoef` bilan tartiblandi.
     - Mobilda (`360×740`) 1-bosqich daraja nishoni va `? Qoida` qaytarildi; desktop (`>= 930px`) layout markazlashgan `560px` bitta ustunga keltirildi.
     - `rxReqSeq` / `reqId` himoyasi (`arenaOyinlar.js` + `IlovaArena.jsx`) bilan kechikib kelgan asinxron javoblar ekranni buzmaydi; 2-bosqich `Enter` bilan tasdiqlash va dublikatda `"Qayta yechildi · Jami N LP"` qo‘shildi; eskirgan `pref.reaction` olib tashlandi.
     - Neon DB `IlovaArenaRedox` `#23` (`NH4NO2 -> N2 + 2H2O`) `turi: 'sinprop'` → `'ichki'` yangilandi.
     - `lib/ilova-redox.js` + `app/api/ilova/kurs/arena-redox/route.js` da daraja bo‘yicha 5 daqiqalik xotira keshi (`redoxDarajaTenglamalariOl`) va dublikatda ortiqcha DB o‘qishini qisqartirish joriy etildi.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** Jonli Edge Playwright tekshiruvi: 2048 2-barmoq surish + `WASD` (`8/8`), RedOX mobil dark/light (`360×740`) va desktop (`1280×800`) vizual tekshiruvi (`0` SVG/JS xato, `0` overflow).
  - **O‘tdi:** `node --test test/ilova-arena-redox.test.js` → **`7/7`** (kesh, barcha `icon(...)` kalitlari, `rxReqSeq`, `wheel`, `overscroll-behavior`).
  - **O‘tdi:** `npm test` → **`587/587` test (`86` suite, `0` fail)**.
  - **O‘tdi:** `npx eslint` (5 ta fayl) → **`0` errors, `0` warnings**.
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato**.
  - **Sinalmadi:** Foydalanuvchining o‘z noutbugida qo‘lda sinab ko‘rish.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.

### 2026-12-17 14:40 (+05:00) — Backend Core · Bosqich 2.8 (YAKUNLANDI): Kimyoviy pazl server verifikatsiyasi + bulut sinxronizatsiyasi + Arena mantiqiy audit tuzatishlari

- **Tuzatilgan ishlar:**
  1. **Kimyoviy pazl backend verifikatori va bulut sinxronizatsiyasi (`lib/ilova-pazl.js`, `app/api/ilova/kurs/arena-pazl/route.js`, `app/api/ilova/kurs/arena-lp/route.js`):**
     - `GET /api/ilova/kurs/arena-pazl` foydalanuvchining bulutda yig‘ilgan rasmlari (`yechilganlar: 0..49`) va `arenaProfil` ni qaytarib, telefon va noutbuk orasida sinxronlaydi.
     - `POST action: 'boshlash'` HMAC-SHA256 imzoli sessiya tokenini beradi; `POST action: 'yakunla'` token imzosi, `userId`, minimal real yig‘ish vaqti (`3×3 >= 5s`, `5×5 >= 15s`, `7×7 >= 35s`), o‘lchamga mos Yordam limiti (`2 / 3 / 5`) va `6` ta/daqiqa DB rate-limitini tekshirib `+1 LP` qo‘shadi.
     - `/api/ilova/kurs/arena-lp` da to‘g‘ridan-to‘g‘ri `oyin: 'pazl'` yopildi (`400`).
  2. **Kimyoviy pazl UI/UX (`app/ilova/kurs/arenaOyinlar.js`, `app/ilova/kurs/IlovaArena.jsx`):**
     - Noutbuk (`>= 900px`, `1280×640`) da doska o‘lchami `280px` → `471px` ga kengaytirildi (`0` overflow).
     - Yorug‘ rejim (`sun`) galereyasida `.cover small`, `.setup small`, filtr tugmalari va `#findJ` qidiruv kontrasti tuzatildi.
     - Bo‘lakni doskadan tashqariga tashlaganda yolg‘on xato chiqmasdan bekor qilinadi; `ArrowLeft`/`ArrowRight` bilan bo‘lak sahifalarini varaqlash va `Yordam · N` hisoblagichi qo‘shildi.
  3. **Umumiy Arena mantiqiy xatolari (`7/7` + Elementlar 2048 chiqish va noutbuk sig‘ishi):**
     - 2048 kirish oynasiga `Arenaga qaytish` tugmasi, bitta toza `Escape` tinglovchisi va `1280×640` 1-ekran sig‘ishi qo‘shildi.
     - `Natijalar → Elementlar 2048` endi `jda-2048-load` so‘raydi, saqlangan o‘yinni o‘chirmaydi va `←` bosilganda `Natijalar` ga qaytadi; `Natijalar` barcha o‘yinlarda bulut sonlarini aks ettiradi.
     - Pazl qayta o‘ynalganda `Yig‘ildi` belgisi saqlanib qoladi; Sirli elementda oddiy o‘yin eski xatolar ro‘yxatini o‘chirmaydi; Pazl va Sirli elementda `+1 LP` ekranda ko‘rsatiladi.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `node --test test/ilova-arena-pazl.test.js` → **`5/5`** (HMAC token, userId izolyatsiya, minimal vaqt, Yordam limiti, `429` cheklov, GET sinxronizatsiya va `/arena-lp` da `400`).
  - **O‘tdi:** Jonli Edge Playwright tekshiruvi: 7 ta umumiy Arena tuzatishi + Pazl desktop `1280×640` (`boardW = 471px`, `scrollH = 640px`, drag-cancel, `Yordam · 0` disabled, `ArrowRight`, light-mode skrinshot) → **`0` xato**.
  - **O‘tdi:** `npm test` → **`592/592` test (`88` suite, `0` fail)**.
  - **O‘tdi:** `npx eslint` (7 ta o‘zgartirilgan fayl) → **`0` errors, `0` warnings**.
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato** (`/api/ilova/kurs/arena-pazl` yig‘ildi).
  - **Sinalmadi:** Foydalanuvchining o‘z qurilmasida qo‘lda o‘ynab ko‘rish.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.

### 2026-12-17 15:00 (+05:00) — Backend Core · Bosqich 2.9 (YAKUNLANDI): Sirli element v2 (60 ta element, 3 pog‘onali server ishoralari, Marafon rejimi) — 5/5 Arena o‘yini to‘liq yakunlandi

- **Bajarilgan ishlar:**
  1. **60 elementlik server bazasi va HMAC verifikatori (`lib/ilova-sirli-element.js`, `app/api/ilova/kurs/arena-sirli/route.js`):**
     - Maktab va olimpiada kimyosining `60` ta asosiy elementi (`1–7` davrlar) aniq IUPAC elektron qobiqlari (`sum(qobiq) === Z`), atom massasi va 3 pog‘onali javob oshkor qilmaydigan ishoralari (`30 / 20 / 10 ball`) bilan yaratildi (`0` nom/belgi/ildiz oshkorligi, `0` kirill).
     - `GET /api/ilova/kurs/arena-sirli`: `60` ta element katalogi, bulutdagi `ochilganlar` (`To‘plamim`) va ochilgan elementlarning to‘liq pasportlarini qaytaradi.
     - `POST savol / ishora / tekshir`: javob hech qachon klientga chiqmaydi; ishoralar `1 → 2 → 3` serverdan HMAC token orqali ochiladi; har bir yangi topilgan element uchun `+1 LP` (`12`/daqiqa DB rate-limit).
     - `lib/ilova-arena-lp.js` `ARENA_SIRLI_ELEMENT_IDLAR` `60` taga kengaytirildi va `/api/ilova/kurs/arena-lp` da to‘g‘ridan-to‘g‘ri `sirli-element` yopildi (`400`). Endi **barcha 5/5 Arena o‘yini** 100% server verifikatsiyasidan o‘tadi.
  2. **O‘yin mexanikasi va UI (`app/ilova/kurs/arenaOyinlar.js`, `app/ilova/kurs/IlovaArena.jsx`):**
     - Eski ochiq 32 talik `cluesS` to‘liq olib tashlandi.
     - **3 ta rejim:** `5 savol`, `10 savol` va **`Marafon ♥♥♥`** (3 ta jon, jonli `🔥 Nx` seriya nishoni, rekord va eng uzun seriya saqlanishi).
     - Bulut bilan sinxron `Elementlar to‘plamim (X / 60)` va har bir ochilgan element uchun to‘liq **Element pasporti** oynasi; klaviatura `1–4`, `H` (ishora), `Enter` va `smReqSeq` race-himoyasi ulandi.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `node --test test/ilova-arena-sirli.test.js` → **`5/5`** (60/60 qobiq va oshkorlik tekshiruvi, `1→2→3` ishora, `+1 LP`, dublikat, `429`, GET pasport sinxronizatsiyasi).
  - **O‘tdi:** Jonli Edge Playwright tekshiruvi (dark & light `360×740`, Marafon `♥♥♥` + `🔥 3x`, 2-ishora, `+1 LP`, 60 element pasporti) → **`0` xato, `0` overflow**.
  - **O‘tdi:** `npm test` → **`597/597` test (`90` suite, `0` fail)**.
  - **O‘tdi:** `npx eslint` (8 ta o‘zgartirilgan fayl) → **`0` errors, `0` warnings**.
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato** (`/api/ilova/kurs/arena-sirli` yig‘ildi).
  - **Sinalmadi:** Foydalanuvchining o‘z qurilmasida qo‘lda o‘ynab ko‘rish.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.


### 2026-12-17 15:23 (+05:00) — Backend Core · Bosqich 2.10 (YAKUNLANDI): Profil xavfsizligi, reyting maxfiyligi (`Maxfiy o‘quvchi`) va `/ilova` Tashqi profil kartasi

- **Bajarilgan ishlar:**
  1. **Yagona maxfiylik va reyting tozalash qatlami (`lib/maxfiylik.js`):**
     - `BOLIMLAR` va `ODDIY_MAXFIYLIK` ga `reyting` (`'Reytingda ko‘rinish'`, standart `'hamma'`) qo‘shildi.
     - `reytingQatoriniTozala(user, { menmi })` yordamchisi yozildi: `reyting === 'hech-kim'` bo‘lsa `ism: 'Maxfiy o‘quvchi'`, `avatar: null`, `profilId: null`, `maxfiy: true`, `profilOchiq: false` qaytaradi; `profil === 'hech-kim'` bo‘lsa `profilId: null`, `profilOchiq: false` bo‘ladi; egasi (`menmi: true`) o‘zini har doim to‘liq ko‘radi.
  2. **Barcha 5 ta reyting API’si PII dan tozalandi:**
     - `app/api/ilova/kurs/arena-lp/route.js`, `app/api/ilova/kurs/arena-2048/route.js`, `app/api/ilova/kurs/audio/reyting/route.js`, `app/api/ilova/kurs/reyting/route.js` (+ `lib/ilova-kurs-reyting.js`), `app/api/leaderboard/route.js`: begona foydalanuvchilarning ichki `userId`, `username`, `role` maydonlari javobdan olib tashlandi; qulflangan o‘quvchilar barcha Top reytinglarda `Maxfiy o‘quvchi` sifatida chiqadi; adminlar barcha reytinglardan chiqarib tashlandi.
     - `app/api/users/[userId]/route.js`: yopiq profilda `fullName`/`avatar`/`university`/`role` sizishi yopildi, tizimga kirmagan mehmonlarga shaxsiy kontakt/ijtimoiy havolalar (`telegram`, `instagram`, `linkedin`, `github`, `twitter`, `website`) yashirildi.
  3. **Tashqi profil API va `/ilova` profil maxfiylik tugmalari:**
     - `app/api/ilova/kurs/profil/route.js` (`PUT`): `/ilova` foydalanuvchisi (Web PWA va APK Bearer) `reyting` va `profil` ni 1 bosishda ochish/qulflashi mumkin; `app/api/ilova/kurs/holat/route.js` da `maxfiylik` qaytariladi.
     - `app/api/ilova/kurs/profil/[kod]/route.js`: autentifikatsiya talab qiluvchi (`401`) xavfsiz tashqi profil vitrinasi (email/telefon/Telegram sizmasdan: ism, avatar, OTM, bio, daraja, seriya, Arena LP/Liga, 2048/RedOX/Krossvord/Pazl/Sirli element va test/audio yig‘indisi); bloklangan, ban qilingan va admin profillar `404`, qulflangan profil `maxfiy: true` (`0` PII).
     - `app/ilova/kurs/IlovaProfilBolimi.jsx`: `Maxfiylik va reyting` kartasi (`Reytingda ko‘rinish` va `Tashqi profil kartasi` tugmalari).
  4. **Tashqi profil oynasi barcha `/ilova` reytinglariga ulandi:**
     - `app/ilova/kurs/IlovaTashqiProfilModal.jsx` (qorong‘i/yorug‘ rejim va `<dialog>` ichida portal-siz `ichkarida` rejimi bilan).
     - `app/ilova/kurs/IlovaReytingBolimi.jsx`, `app/ilova/kurs/AudioReytingBolimi.jsx`, `app/ilova/kurs/IlovaArena.jsx`, `app/ilova/kurs/arenaOyinlar.js`: Test reytingi (Shohsupa, TOP-5, Umumiy Kurs XP), Audio Shohsupa + Top 4–10, Arena LP Top-10 va Elementlar 2048 Top-10 qatorlaridan ochiq profillar bosilganda tashqi profil kartasi ochiladi, qulflanganlar qulf belgisi bilan yopiq qoladi.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `node --test test/ilova-profil-maxfiylik.test.js` → **`5/5`** (`reytingQatoriniTozala`, `PUT /api/ilova/kurs/profil`, `GET /api/ilova/kurs/profil/[kod]` 401/404/maxfiy/ochiq PII tekshiruvi, `arena-lp` va `audio/reyting` qulfi, `arenaOyinlar.js` `jda-open-profile` ko‘prigi).
  - **O‘tdi:** `npm test` → **`602/602` test (`93` suite, `0` fail)**.
  - **O‘tdi:** `npx eslint` (18 ta o‘zgartirilgan/yangi fayl) → **`0` errors** (5 ta oldindan mavjud warning).
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato** (`/api/ilova/kurs/profil/[kod]` dinamik marshrut sifatida yig‘ildi).
  - **Sinalmadi:** Haqiqiy brauzerda qo‘lda ochib vizual tekshirish.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.


### 2026-12-17 20:20 (+05:00) — Backend Core · Bosqich 2.10.1 (QAYTA AUDIT TUZATISHLARI 9/9 YAKUNLANDI): Profil maxfiyligi, reytinglar va tashqi profil chuqur qayta audit tuzatishlari

- **Tuzatilgan `9/9` topilma (`4 ta P1` + `5 ta P2`):**
  1. **P1-1 (`components/StarsDisplay.jsx`):** Maxfiy va profili yopiq qatorlarda buzilgan `/profil/maxfiy-1` (404) havola va `@null` matni olib tashlandi; faqat `profilOchiq && userId` bo‘lganda `<Link>` ishlaydi, qulflanganlar qulf ikonkali oddiy `<div>` bo‘lib chiqadi.
  2. **P1-2 (`app/api/mobile/home/route.js`):** Mobil global reytingga `isBanned: false`, `role: { notIn: ADMIN_ROLLAR }` va `reytingQatoriniTozala()` qo‘shildi (`ahead` hisobi ham filtrlandi).
  3. **P1-3 (`app/api/ilova/kurs/profil/[kod]/route.js`, `lib/maxfiylik.js`):** Daqiqasiga `30` so‘rov DB tezlik cheklovi (`tezlikOshdimiDb`, `429`), ichki `cuid` `id` orqali qidirish va sizdirishni butunlay o‘chirish (`where: { userId: kod }`, `profilId: user?.userId || null`), ikki tomonlama `userBlock` tekshiruvi (`404`) va `korinadimi(..., 'reyting')` qo‘llandi.
  4. **P1-4 (`app/api/users/[userId]/route.js`, `app/profil/[userId]/page.js`, `app/api/users/search/route.js`):** Yopiq veb profilda `id`/`userId`/`username`/`isVerified` nolga tushirildi (`@null` va `ID:` oldi olindi), ikki tomonlama blok qo‘shildi; qidiruvda profili yopiq foydalanuvchilarning `avatar`/`university`/`role`/`bio` maydonlari begonalardan yashirildi.
  5. **P2-5 (`lib/maxfiylik.js`, `app/ilova/kurs/IlovaProfilBolimi.jsx`):** Vebdan tanlangan `reyting: 'dostlar'` endi umumiy reytinglarda `Maxfiy o‘quvchi` bo‘lib chiqadi (`m.reyting !== 'hamma'`); ilova tugmalari `=== 'hamma'` ga o‘tkazildi.
  6. **P2-6 (`app/ilova/kurs/IlovaProfilBolimi.jsx`):** Reyting qulflanganda 2-qator aniq `"Yashirin · Reyting qulflangani uchun karta ham yashirin"` holatini ko‘rsatadi.
  7. **P2-7 (`app/ilova/kurs/IlovaReytingBolimi.jsx`):** `24 soatlik bonus olgan o‘quvchilar` qatorlariga ham tashqi profil oynasi va qulf belgisi ulandi.
  8. **P2-8 (`app/ilova/kurs/IlovaProfilBolimi.jsx`, `app/ilova/kurs/IlovaTashqiProfilModal.jsx`):** Light Frost yorug‘ rejim kontrastlari tuzatildi (`text-emerald-800` / `text-amber-900`); modalda `AbortController` va `setMalumot(null)` qo‘shildi.
  9. **P2-9 (`app/api/ilova/kurs/profil/route.js`):** `PUT` da noto‘g‘ri qiymat yoki bo‘sh tana qat’iy `400` qaytaradi.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `node --test test/ilova-profil-maxfiylik.test.js` → **`5/5`** (`dostlar` reyting qulfi, `cuid` sizmasligi, `PUT` `400`, ikki tomonlama blok `404`, `cuid` lookup `404`, `30/daq` rate-limit `429`).
  - **O‘tdi:** `npm test` → **`602/602` test (`93` suite, `0` fail)**.
  - **O‘tdi:** `npx eslint` (12 ta fayl) → **`0` errors** (6 ta oldindan mavjud `<img>` warning).
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato**.
  - **Sinalmadi:** Haqiqiy brauzerda qo‘lda tekshirish.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.


### 2026-12-17 20:35 (+05:00) — Backend Core · Bosqich 2.10.2 (3-AUDIT TUZATISHLARI 6/6 YAKUNLANDI): Test yakunlash, hamkorlik leaderboard, SQL cuid fallback va Chat yopiq profil tuzatishlari

- **Tuzatilgan `6/6` topilma (`4 ta P1` + `2 ta P2`):**
  1. **P1-1 (`app/api/ilova/kurs/test/route.js`):** Barcha 3 ta yakunlash/tekshirish tarmog‘iga `testReytinginiTozala()` ulandi — TOP-5, `mukofotOlganlar` va `oltinchiNomzod` dan begona `userId`, `username`, `role`, `privacySettings` va qulflangan o‘quvchining shaxsiyati to‘liq tozalandi (`top5danTushdiBildir` ichki `xomReyting` bilan ishlashda davom etadi).
  2. **P1-2 (`lib/ilova-kurs-reyting.js`):** Ikkala SQL mapper’da `user.userId: r.publicUserId || null` qilindi (ommaviy `userId` bo‘lmaganda ichki DB `cuid` sizmaydi).
  3. **P1-3 (`app/api/hamkorlik/[slug]/route.js`):** Ochiq hamkorlik leaderboard’iga `isBanned: false` va `reytingQatoriniTozala()` ulandi.
  4. **P1-4 (`app/api/users/[userId]/route.js`, `app/chat/korinish.js`):** Yopiq profil javobiga `isPrivate: true` qo‘shildi va Chat tezkor profili `isPrivate || error === 'PROFILE_PRIVATE'` ni tekshiradi.
  5. **P2-5 (`app/ilova/kurs/IlovaProfilBolimi.jsx`):** Reyting qulflanganda 2-tugma (`Yashirin`) `disabled` qilindi (chalkash toast chiqmaydi).
  6. **P2-6 (`app/ilova/kurs/IlovaProfilBolimi.jsx`, `app/ilova/kurs/IlovaKursIlova.jsx`):** `onMaxfiylikYangilandi` orqali `PUT` javobidagi `data.maxfiylik` darhol `holat.maxfiylik` ga sinxronlanadi.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `npx eslint` (7 ta fayl) → **`0` errors** (4 ta oldindan mavjud warning).
  - **O‘tdi:** `npm test` → **`602/602` test (`93` suite, `0` fail)**.
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato**.
  - **Sinalmadi:** Haqiqiy brauzerda qo‘lda tekshirish.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.


### 2026-12-17 20:58 (+05:00) — Backend Core · Bosqich 2.11 (YAKUNLANDI): Test formulalari chuqur auditi (`3 500` savol / `17 550` matn) va barcha `9/9` formula buzilishini tuzatish

- **Tuzatilgan ishlar:**
  1. **Inline KaTeX baseline va yorug‘ rejim kontrasti (`components/BoyitilganMatn.jsx`, `app/globals.css`):**
     - Oddiy inline `$...$` formulalardan `inline-block overflow-x-auto` olib tashlanib `inline align-baseline` qilindi (formulalarning satrdan tepaga sakrashi va pastki indeks kesilishi yopildi); faqat `> 52` belgili uzun tenglamalar `inline-block overflow-x-auto align-middle` da qoladi.
     - Display `$$...$$` konteynerida qattiq `text-slate-100` o‘rniga `text-[var(--ilova-text,var(--v3-matn,#f1f5f9))]` qo‘yildi; `.boyitilgan-matn .katex` shrift va satr balandligi uyg‘unlashtirildi.
  2. **Kimyoviy va matematik formula parseri to‘liq yangilandi (`lib/kimyo-matn-format.js`):**
     - **Matematik / ekvivalent tenglamalar:** `atomikKasrlarniOgir()` va `funksiyaArgFormatla()` orqali `E(asos) = Mr / n(OH)`, `E(oksid) = Mr / (V · n)`, `m(A) / E(B) = m(B) / E(A)`, `C% = [A / (A + B)] · 100%` to‘liq va aniq KaTeX kasrga o‘tkaziladi (`0` ma’no buzilishi).
     - **Parchalanish reaksiyalari va genetik zanjirlar:** `2KClO3 = 2KCl + 3O2`, `2HgO = 2Hg + O2`, `Zn + 2NaOH = Na2ZnO2 + H2↑`, `P → P2O5 → H3PO4 → Na3PO4 → Ca3(PO4)2` yaxlit `\ce{...}` ichida chiqadi.
     - **En-dash (`–`) organik, gomologik va polimerlar:** `CH2=CH–CH3`, `C6H5–CH=CH2`, `CnH2n+2`, `CnH2n`, `CnH2n-2`, `CnH2n-6`, `(C6H10O5)n`, `(H2O)n`, `M(OH)n`.
     - **Kompleks tuzlar, elektron konfiguratsiya, gibridlanish, gidratlar, gaz/cho‘kma va qo‘shimchalar:** `K3[Fe(CN)6]`, `[Ag(NH3)2]OH`, `1s2 2s2 2p6 3s2 3p2`, `3d5 4s1`, `sp2`/`sp3`, `CaHPO4 · 2H2O`, `K2SO4·Al2(SO4)3`, `2CaSO4·H2O`, `CaSO4·0,5H2O`, `Al2O3·nH2O`, `Cl2↑`, `H2SiO3↓`, `KNO3ning` (`\ce{KNO3}ning`).
     - Har bir bosqich `qismgaQolla()` orqali ajratilib, `$...$` ichma-ich kirish (`K2SO4·Al2(SO4)3`) xavfi butunlay yopildi.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `3 500` ta real sinf testi + `kimyo-kurs-1-5.json` (`17 550` ta matn) KaTeX (`throwOnError: true`) tekshiruvi → **`0` KaTeX xato, `0` buzilgan tenglama, `0` qolib ketgan kompleks/elektron konfig/gidrat/qo‘shimchali formula**.
  - **O‘tdi:** `npm test` → **`603/603` test (`93` suite, `0` fail)** (`test/ilova-kurs-kimyo.test.js` ga `V6-Formula-Audit` qo‘shildi).
  - **O‘tdi:** `npx eslint` (3 ta fayl) → **`0` errors, `0` warnings**.
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato**.
  - **Sinalmadi:** Haqiqiy brauzerda jonli test ekrani skrinshotlari (keyingi dizayn bosqichida birga tekshiramiz).
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.


### 2026-12-18 15:57 (+05:00) — Backend Core · Bosqich 2.11.1 (QAYTA AUDIT 8/8 TUZATILDI): Neon DB `35 670` ta real savol/variant/izoh matni va veb test sahifalari formula himoyasi

- **Tuzatilgan `8/8` topilma:**
  1. **Darajali tenglamalar (`lib/kimyo-matn-format.js`):** `N = n^2`, `N = 2n^2`, `N = 2·n²` endi to‘liq `$N = n^{2}$`, `$N = 2n^{2}$`, `$N = 2 \cdot n^{2}$` ko‘rinishida chiqadi (daraja tashqariga tushib qolmaydi).
  2. **Unicode zaryadli yarim-reaksiyalar:** `Na → Na⁺`, `Mg → Mg²⁺`, `Cl → Cl⁻`, `O → O²⁻` endi `$\ce{Na -> Na^{+}}$`, `$\ce{Mg -> Mg^{2+}}$` ko‘rinishida to‘liq chiqadi.
  3. **Allotropik `+` siz reaksiyalar:** `3O2 = 2O3 − 289 kJ` → `$\ce{3O2 = 2O3}$ − 289 kJ` (bo‘shliqsiz `CH2=CH2` organik qo‘sh bog‘ga tegmasdan!).
  4. **Ilmiy sonlar, manfiy darajali birliklar va pastki kimyo indekslar:** `6,02 · 10^23 mol^-1` → `$6{,}02 \cdot 10^{23}\,\text{mol}^{-1}$`, `1,66·10^-27 kg` → `$1{,}66 \cdot 10^{-27}$ kg`, `(D_H2)` → `($D_{\ce{H2}}$)`.
  5. **Elektron konfiguratsiyalar, olijanob gaz qobig‘i, qisman zaryad va tartib raqamlari:** `[Ne] 3s¹` → `$[\text{Ne}]\,3s^{1}$`, `1s² 2s² 2p⁶` → `$1s^{2}\,2s^{2}\,2p^{6}$`, `2p³` → `$2p^{3}$`, yakka `[He]`/`[Ne]`/`[Ar]` kompleksga aylanmaydi (`badBrackets: 0`), `Hδ⁺`/`Clδ⁻` → `$\ce{H^{\delta+}}$`/`$\ce{Cl^{\delta-}}$`, `₈O`/`₁₇Cl` → `$\ce{_{8}O}$`/`$\ce{_{17}Cl}$`, `CH₄`/`CO₂`/`H₂SO₄` → `\ce{...}`, `E2On` → `$\ce{E2O_n}$`.
  6. **4 ta veb test sahifasiga `BoyitilganMatn` ulandi:** `app/testlar/kimyo-0-dan/KursTest.jsx`, `app/testlar/ustoz/[id]/page.js`, `app/testlar/yozma/[id]/page.js`, `app/nazorat/kimyo0dan-1-chorak/NazoratTest.jsx`.
  7. **Dublikat chaqiruv olib tashlandi:** `app/ilova/kurs/IlovaMasalaNatijaKartasi.jsx` da tashqi `kimyoMatnniLatexga()` dublikatlari olib tashlandi.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** Jonli Neon DB (`85 KursMavzuTest + 5 300 KursSavolBank + 445 QuizQuestion` = **`35 670` ta matn**) chuqur auditi → **`katexErr: 0`, `notIdempotent: 0`, `latexBoyMatnErr: 0`, `brokenWordInMath: 0`, `badBrackets: 0` (oldin `55`), `weirdMath: 0`, `subSupAll: 0` (oldin `43`), `rawFormulaLeftOutside: 0`**.
  - **O‘tdi:** Lokal `3 500` sinf testi (`17 550` matn) → **`katexErr: 0`, `boshqaXomFormulaTashqarida: 0`**.
  - **O‘tdi:** `npm test` → **`603/603` test (`93` suite, `0` fail)**.
  - **O‘tdi:** `npx eslint` (8 ta fayl) → **`0` errors** (3 ta oldindan mavjud warning).
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato**.
  - **Sinalmadi:** Haqiqiy brauzerda dizayn va vizual tekshiruv (keyingi bosqichda o‘tkaziladi).
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.


### 2026-12-19 00:40 (+05:00) — Frontend · Bosqich 2.12 (YAKUNLANDI): Test bo‘limi 3D Zumrad Glass qayta dizayni (Katalog, Yechish, Natija va Tahlil)

- **Tegilgan fayllar:**
  - `app/ilova/kurs/IlovaTestShishasi.module.css` (yangi — Tungi va Yorug‘ rejimdagi 3D Zumrad Liquid Glass tizimi)
  - `app/ilova/kurs/IlovaTestlarBolimi.jsx` (katta ustki oyna olib tashlandi; qutisiz sarlavha + `10/15/20` savol soni + progress chizig‘i; simmetrik `Barchasi | 7–10-sinf` paneli; chiziqli filtrlar; to‘liq kenglikdagi 3D zumrad kartalar; bazada `abituriyent` testlari `0` ta bo‘lgani uchun bo‘sh `Abituriyent` tabi UI da yashirildi — backend/baza tuzilmasi o‘chirilmadi)
  - `app/ilova/kurs/IlovaQuizShishasi.module.css` va `app/ilova/kurs/IlovaTestEkrani.jsx` (shaffof HUD boshqaruv, 3D savol oynasi, yoritilgan `A/B/C/D` javob plitalari, 3D tasdiq modali)
  - `app/ilova/kurs/IlovaTestNatijaEkrani.jsx` (dinamik nurli 3D natija sahnasi, gradient halqa, 3 ustunli `To‘g‘ri / Xato / XP` metrika, `1 ✓ 2 ✗` savollar xaritasi, segmentli `Hammasi / Xatolar / To‘g‘ri` filtri, `Kalit ✓` / `Sizning javob` va `Yechim` bloki)
- **ESLATMA (keyingi bosqich uchun):** `testTuri = 'abituriyent'` backend/admin/baza tuzilmasi saqlab qolingan (hozir jonli DB da `0` ta test, faqat `sinf` 40 ta / 3 500 savol bazasi bepul ko‘rinadi). Kelajakda abituriyent testlari konsepsiyasini foydalanuvchiga eslatish va qayta ko‘rib chiqish kerak.
- **Dalillar:** `eslint` (`0` xato), `npm test` (`603/603`, `93` suite), `npx next build` (`305/305` sahifa), Playwright bilan Tungi va Yorug‘ rejimlardagi 7 ta jonli skrinshot vizual tasdiqlandi.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.


### 2026-12-20 11:24 (+05:00) — Frontend · Bosqich 2.12.1 (YAKUNLANDI): Alohida 3D generatsion rasmli Test Bosh Oynasi (Hub) + Ishchi Oyna arxitekturasi

- **Qo‘shilgan 5 ta shaffof 3D WebP illyustratsiya (`public/ilova/kurs/rasmlar/`):**
  - `test-hub-sinf.webp` (33 KB), `test-sinf-7.webp` (41 KB), `test-sinf-8.webp` (77 KB), `test-sinf-9.webp` (95 KB), `test-sinf-10.webp` (49 KB).
- **Tegilgan fayllar:**
  - `app/ilova/kurs/IlovaTestlarBolimi.jsx` va `app/ilova/kurs/IlovaTestShishasi.module.css` — 2 bosqichli arxitektura: (1) alohida **Test Bosh Oynasi (Hub)** — flagship `Sinf testlari` kartasi, 2×2 `7–10-sinf` 3D bento kartalari, tezkor `Davom ettirish` / `Takrorlash` qatorlari hamda kelajakdagi test turlari (`Abituriyent`, `Kurs`, va h.k.) uchun kengayuvchan bloklar; (2) **Ishchi Oyna** — oldingi toza katalog + `←` qaytish tugmasi va `registerBackInterceptor`.
  - `app/ilova/kurs/IlovaKursIlova.jsx` — `IlovaTestlarBolimi` ga `registerBackInterceptor` ulandi.
- **Dalillar:** `eslint` (`0` xato), `npm test` (`603/603`), `npx next build` (`305/305`), Tungi va Yorug‘ rejimdagi 9 ta jonli skrinshot vizual tasdiqlandi.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.


### 2026-12-20 12:30 (+05:00) — Frontend · Bosqich 2.12.2 (YAKUNLANDI): Natija oynasini 3D shisha kubok/qalqon/qum-soat darajasiga ko‘tarish

- **Qo‘shilgan 3 ta shaffof 3D WebP natija ramzi (`public/ilova/kurs/rasmlar/`):**
  - `test-natija-alo.webp` (42 KB, `80%+` — zumrad-oltin kristall kubok + yulduz)
  - `test-natija-orta.webp` (39 KB, `50–79%` — oltin-zumrad kristall qalqon + kolba)
  - `test-natija-past.webp` (65 KB, `<50%` — shaffof shisha qum-soat + qayta urinish yoyi)
- **Tegilgan fayllar:**
  - `app/ilova/kurs/IlovaTestNatijaEkrani.jsx` va `app/ilova/kurs/IlovaTestShishasi.module.css` — oddiy yassi SVG halqa o‘rniga assimetrik 3D zumrad natija sahnasi (`foiz` + `ball` + gradient progress + o‘ngda erkin 3D kubok/qalqon/qum-soat), `Qayta yechish` + `Xatolar (N)` tezkor tugmasi, yagona birlashtirilgan Tahlil + Savollar xaritasi (`1 ✓ 2 ✗`) paneli va tanlanmagan chalg‘ituvchi variantlarni yumshoq xiralashtirish (`tahlilVariantXira`).
- **Dalillar:** `eslint` (`0` xato), `npm test` (`603/603`), `npx next build` (`305/305`), 90% va 75% natija ekranlarining Tungi va Yorug‘ skrinshotlari vizual tasdiqlandi.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.


### 2026-12-20 13:24 (+05:00) — Frontend · Bosqich 2.12.3 (AUDIT TUZATISHLARI YAKUNLANDI): Test bo‘limi 8/8 audit topilmasi + regressiya testi (`608/608`)

- **Tuzatilgan topilmalar:**
  1. `app/ilova/kurs/IlovaTestEkrani.jsx` + `IlovaQuizShishasi.module.css` — bo‘sh `savollar` fallback `.ekran` konteyneriga o‘raldi (CSS tokenlari tiklandi); chiqish/yakunlash tasdiq modalida xavfli amallar uchun alohida `.xavfBtn` ajratildi.
  2. `app/ilova/kurs/IlovaTestlarBolimi.jsx` — foydalanuvchi kesimidagi `TEST_OYNA_XOTIRA` orqali testdan qaytganda `korinish`, `sinf`, `tanlanganSoni` va filtr saqlanib qoladi; Hub `Davom ettirish` tugmasiga `Ochilmoqda…` holati va `role="alert"` xato bloki qo‘shildi; `raqamFormatla` + dublikat yorliq olib tashlandi; `kursFiltr` sinxronlandi; 5 ta WebP rasmga aniq `width`/`height` kiritildi.
  3. `app/ilova/kurs/IlovaTestNatijaEkrani.jsx` + `IlovaTestShishasi.module.css` — `setTimeout` o‘rniga `requestAnimationFrame` + cleanup; `onQaytaYech` bo‘lmaganda `.ctaYordamchiToliq`; `berilganXp === 0` uchun aniq izoh; `.natijaTestNom` 2 qatorli clamp; 3 ta kubok/qalqon/qum-soat rasmiga `width`/`height`; eski `.halqaYoy` qoldig‘i tozalandi.
  4. `test/ilova-test-bolimi-dizayn.test.js` + `package.json` — 5 ta yangi regressiya testi qo‘shildi.
- **Dalillar:** `eslint` (`0` xato), `npm test` (`608/608`, `94` suite), `npx next build` (`305/305`), jonli Playwright audit (`320/360/390/1280px` — `10/10` ekranda `0` overflow/clipping, `afterExitFromTest.stayedOn8Sinf: true`, `kalitYopiq` `0` xato).
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.


### 2026-12-20 14:47 (+05:00) — Backend Core + Frontend · Bosqich 2.13 (YAKUNLANDI): Kuchli server bosimi, DB indekslar, Reyting/LP/Maxfiylik va Kutilmagan mijoz baglari (3 to‘lqinli audit tuzatishlari)

- **Bajarilgan ishlar:**
  1. **1-to‘lqin (P0 — Server xavfsizligi, DB tranzaksiyalari, Reyting/Maxfiylik, Test/Duel/Formula):**
     - `lib/ilova-arena-lp.js`: `IlovaArenaProfil` da `SELECT ... FOR UPDATE`, `createMany({ skipDuplicates: true })` (PostgreSQL `25P02` tranzaksiya qulashini yopish), `!takroriy` da bugungi `kunlikLp` ni ustidan yozmaslik.
     - `app/api/ilova/kurs/arena-2048/route.js`: `FOR UPDATE` yagona `$transaction` ichida replay + LP, `tezlikOshdimiDb`, deterministik `orderBy` (`updatedAt`, `userId`).
     - `lib/ilova-sirli-element.js`, `app/api/ilova/kurs/arena-sirli/route.js`, `arena-pazl/route.js`, `arena-krossvord/route.js`, `arena-redox/route.js`: `sirli` tokenini **AES-256-GCM (`v3`)** bilan shifrlash + `rid` bir martalik raund iste’moli, barcha arena POST’lariga `tezlikOshdimiDb` + ikki qatlamli cheklov.
     - `app/api/ilova/kurs/audio/route.js`, `audio/xatchop/route.js`, `lib/tezlik-cheklov.js`: `hodisaVaqtiMs` ni `-15s..+5s` gacha toraytirib anti-cheat delta hisobini server `updatedAt`/`hozirMs` ga o‘tkazish, admin Audio XP bloklash, `audio/xatchop` da `if (cheklov)` va `updateMany({ id, userId })`, `tezlikOshdimi` da `MAX_JURNAL_HAJMI = 2000` va 60s throttle (`O(N^2)` CPU oldini olish).
     - `app/api/ilova/kurs/reyting/route.js`, `lib/ilova-kurs.js`: `oltinchiNomzod` maxfiylik sizishi yopildi, `joriyOrin` ga `userId`/`user` qo‘shildi, `top5KesimHisobla` tezlashtirildi.
     - `lib/missions.js`, `lib/cron-ishlar.js`, `app/api/cron/yangi-kun/route.js`, `ertalab/route.js`, `app/api/profil/route.js`: `missiyaKuni()` → `toshkentUtcKun()`, `totalPoints` qo‘shish + `FOR UPDATE` double-star himoyasi, `haftalikniTozala()` va yangi `oylikniTozala()` hamda `eskiSorovLimitlarniTozala()` ni `yangi-kun` (00:00 Toshkent) cron’iga o‘tkazish; `GET /api/profil` da `toshkentKunOraligi().boshi`.
     - `app/api/ilova/kurs/holat/route.js`, `profil/[kod]/route.js`, `IlovaKursIlova.jsx`, `IlovaBoshSahifa.jsx`, `IlovaProfilBolimi.jsx`, `IlovaTashqiProfilModal.jsx`: OTM kursi `User.level` o‘rniga haqiqiy `daraja(user.stars)` va `effectiveVisitStreak(user)` ulanishi, `yechilganTestlar` da faol test filtri, avatar `onError` + scroll lock + `registerBackInterceptor`.
     - `IlovaTestEkrani.jsx`, `IlovaDuelJangEkrani.jsx`, `IlovaDuelBolimi.jsx`, `lib/kimyo-matn-format.js`, `components/BoyitilganMatn.jsx`: test `00:00` cheksiz 1s bo‘ronini yopish + `pagehide`/`hidden` flush + `saqlash` auto-yakun, Duel kesh/xato rasm tugmasi va stale poll taymeri himoyasi, Unicode organik formulalar (`CH₂=CH–CH₃` → `$\ce{CH2=CH-CH3}$`) va ko‘p qatorli `$$...$$` / valyuta `$` himoyasi.
  2. **2-to‘lqin (P1 — DB indekslar, Neon pool, og‘ir so‘rovlar va reytinglar):**
     - `prisma/schema.prisma` + `prisma/migrations/20261220143000_bosim_va_reyting_indekslar/migration.sql`: 8 ta jadvalga (`User`, `ProfilLog`, `KursMavzuUrinish`, `IlovaKirishKod`, `KursDuel`, `Tolov`, `KursQollanmaOqish`, `IlovaArenaLpJurnal`) 18 ta kompozit indeks qo‘shildi.
     - `lib/prisma.js`, `lib/prisma-manzil.js`: production `connection_limit=5` va doimiy `globalForPrisma` kesh.
     - `audio/reyting/route.js`, `holat/route.js`, `test/route.js`, `lib/ilova-bepul.js`, `duel/route.js`, `tolov/route.js`, `lib/ilova-tolov.js`, `tolov/webhook/route.js`, `masala/route.js`, `qollanma/route.js`, `lib/ilova-kurs-auth.js`, `lib/ilova-bildirishnoma.js`: bounded SQL CTE (`audio/reyting`, `holat` pending-rank), `test` da `after()` TOP-5 va aniq `kerakliIds`, `bepulDuelGuruhlariniYukle` da `savollar` yuklamaslik, `duel` da N+1 preload + rate-limit + privacy masking, `tolov` da `noyobSummaTop(summa, db)` + `FOR UPDATE` + Payme `P2002` + `take: 500`, `masala`/`qollanma` 4MB+ PDF streaming, `bcrypt.hash` `$transaction` tashqarisiga, cron 50s deadline.
     - `arena-lp/route.js`, `api/leaderboard/route.js`, `api/mobile/home/route.js`, `api/admin/leaderboard/route.js`, `lib/ilova-kurs-reyting.js`, `api/users/search/route.js`, `api/ilova/kurs/profil/route.js`, `api/ilova/kurs/push/route.js`, `AudioReytingBolimi.jsx`, `StarsDisplay.jsx`, `IlovaReytingBolimi.jsx`: deterministik tie-breaker va aniq `myRank`, ota-kurs rekursiv CTE (`kurs_ajdodlar`), email qidiruvda maxfiy profil himoyasi, `POST /profil` `doskaTugaydi` + rate-limit, `AbortController` + `reqIdRef` va `reytingKesh` tozalash.
  3. **3-to‘lqin (P2 — 2048/Pazl/Krossvord, Back/URL, Auth polling, `P2002`, `showModal`):**
     - `useIlovaKursHolat.js`, `IlovaTestlarBolimi.jsx`, `IlovaTestNatijaEkrani.jsx`, `useIlovaAuthPolling.js`, `IlovaModallarQobiq.jsx`, `IlovaAuthEkrani.jsx`, `IlovaArena.jsx`, `arenaOyinlar.js`, `elon/tasdiq/route.js`, `video/route.js`, `lib/streak.js`: Back interceptor stack + `moslashOchiq` + toza URL push + `testniOch` sequence ref, Home tugmasidan `boshlangichTur` ishchi oynaga kirish, `Qayta yechish` yuklanish holati, Auth polling `tab` bugi va o‘lik token tozalash, `showModal()` `try/catch`, concurrent `upsert` `P2002` catch, 2048 navbat prefiksini ona komponentda tozalash + `401` + `pointerId`, Pazl `jShow` guard, Krossvord `viewOnly` retry va xato matni.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `npx prisma validate` & `npx prisma generate` → **valid**.
  - **O‘tdi:** `npm test` → **`614/614` test (`94` suite, `0` fail)** (yangi `test/bosim-reyting-baglar-audit.test.js` qo‘shildi).
  - **O‘tdi:** `npx eslint` (18 ta o‘zgartirilgan frontend fayl) → **`0` errors**.
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato**.
  - **Eslatma (DB migratsiya):** `prisma/migrations/20261220143000_bosim_va_reyting_indekslar/migration.sql` tayyor; jonli Neon DB ga hali `prisma migrate deploy` qilinmadi (deploy bosqichida qo‘llanadi).
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.



### 2026-12-20 15:47 (+05:00) — Backend Core + Frontend · Bosqich 2.14 (YAKUNLANDI): Misli ko‘rilmagan 4 tomonlama auditning barcha 64/64 topilmasi tuzatildi

- **Bajarilgan ishlar:**
  1. **`/ilova` regressiyalari, iOS Safari < 16.4 va Arena/Duel/Missiya:**
     - `lib/ilova-bepul.js`: `duelGuruhKursiniTaminla` dan mavjud bo‘lmagan `sinovKun`/`sinovDarsSoni` olib tashlandi; inline `savollar` li bepul duel testlari yuklanadigan qilindi.
     - `app/api/ilova/kurs/audio/route.js`: `GET` dagi ortiqcha `audio_post` rate-limit olib tashlandi; `prisma/schema.prisma` da `KursAudioTinglash.updatedAt` qo‘shilib 3 soniyalik Audio XP eksployti yopildi.
     - `lib/missions.js`: `@db.Date` → Toshkent yarim tuni (`toshkentKunOraligi`) konvertatsiyasi bilan 00:00–04:59 faolliklari to‘g‘ri taniladi.
     - `components/BoyitilganMatn.jsx`, `lib/kimyo-matn-format.js`: iOS Safari < 16.4 ni parse bosqichida qulatuvchi barcha lookbehind (`(?<=` / `(?<!`) regexlari lookbehind-siz `inlineBolaklargaAjrat` va `prefiksAlmashtir` ga o‘tkazildi.
     - `app/api/ilova/kurs/duel/route.js` + `IlovaDuelBolimi.jsx`: `tarix` `duelUserniTozala()` bilan tozalandi va `menBirinchimi` qo‘shildi.
     - `arena-sirli/route.js`, `arena-2048/route.js`, `IlovaTestEkrani.jsx`, `IlovaArena.jsx`, `lib/ilova-kurs-reyting.js`, `useIlovaKursHolat.js`: server-side ishora hisobi, `boshlash` `FOR UPDATE`, `yakunChaqirildi` dublikat himoyasi, `jdaJourney2Sess` mosligi, real PostgreSQL da bo‘sh CTE tezkor qaytishi, `moslashKorinadi` va dublikat `arenaOyinOchiq` history push tuzatildi.
  2. **PWA, Service Worker, Shriftlar, Scroll-Qulf va Media Pleyerlar:**
     - `public/ilova-sw.js`, `IlovaKursIlova.jsx`: oflayn audiokitoblar (`jda-audio-offline-*`) SW yangilanganda o‘chmaydi; `{ ignoreSearch: true }` bilan `?v=` statik assetlar keshdan ishlaydi; mobil o‘rnatish oynasida ham SW ro‘yxatdan o‘tkaziladi.
     - `app/ilova/layout.js`, `app/ilova/error.js`, `IlovaKirishShishasi.module.css`, `IlovaQuizShishasi.module.css`: `--font-dm-sans`/`--font-syne` shriftlari tiklandi, iOS notch `env(safe-area-inset-top)` va `/ilova` `ErrorBoundary` qo‘shildi.
     - `lib/scroll-qulf.js`: barcha 12 ta `/ilova` modali reference-counted `scrollQulfla()` ga o‘tkazildi (`overflow: hidden` muzlab qolishi yopildi).
     - `lib/ilova-audio-kesh.js`, `IlovaAudioBolimi.jsx`, `AudioDiktorSheet.jsx`, `IlovaQollanmaPleyer.jsx`, `IlovaQrSkanerModal.jsx`, `IlovaTolovModal.jsx`, `useIlovaVideoNazorat.js`, `useIlovaVideoEkran.js`, `masalaRasmSiqish.js`, `IlovaMasalaBolimi.jsx`, `IlovaMashqEkrani.jsx`: audio `onError` cheksiz qayta urinish bo‘roni, `oflaynKalit` mosligi, blob URL tozalash, scrubber `onPointerCancel`, `AudioDiktorSheet` `AbortController`, PDF `renderSeqRef` + `12MP`/`4096px` canvas cheklovi + pinch-zoom commit, QR `NotAllowedError` qayta so‘ramaslik + `kodYubor` in-flight qulfi, To‘lov cheki klient JPEG siqish (`<= 1.5 MB`) + `inFlightRef`, Video `AbortController` + `WakeLockSentinel` `visibilitychange`, Masala rasm downscale + stale blob revoke, Mashq optimistik rollback.
  3. **Butun Platforma Xavfsizligi (IDOR, XSS, SSRF, RBAC, Imtihon/XP):**
     - `app/api/ustoz/talaba/route.js`: barcha `student: true` → `SAFE_STUDENT_SELECT` (parol xeshi sizishi yopildi) + 24 soatlik `rad` qayta taklif cooldown.
     - `app/api/profil/ustozlarim/route.js`: mustaqil qo‘shilish `holat: 'talaba_sorov'` (ustoz tasdiqlamaguncha faol bo‘lmaydi, `rad` qilinganlar `403`).
     - `lib/xavfsiz-havola.js`, `next.config.mjs`, `profil/learning/route.js`, `ustoz/new-vazifa/route.js`, `hamkor/videolar/route.js`, `ustoz/natijalar/page.js`, `ProfileLearning.jsx`, `ustoz/new-vazifa/page.js`, `kanallar/[slug]/page.js`: server + klient `http/https` URL tekshiruvi (`javascript:`/`data:` bloklandi) + HSTS va CSP sarlavhalari.
     - `lib/pdf-baytlar.js`, `admin/certificates/route.js`, `certificates/seal/route.js`, `telegram/rasm/route.js`: muhr SSRF `xavfsizTashqiHttpsTekshir` + `redirect: 'error'` + `rasmSehrliBaytTuri` sehrli bayt tekshiruvi.
     - `admin/moderation/banned/route.js`, `admin/telegram/iqtibos/route.js`, `admin/chat/route.js`, `repititorlar/route.js`, `ustoz/fayl/route.js`, `profil/hikoyalar/route.js`, `auth/change-password/route.js`: RBAC qat’iylashtirildi, hardcoded `343229943` backdoor olib tashlandi, Vercel Blob `DELETE` `pathname` tekshiruvi, hikoya `postId` blok/maxfiylik tekshiruvi va parol rate-limit qo‘shildi.
     - `hamkorlik/[slug]/route.js`, `testlar/yozma/[id]/route.js`, `testlar/ustoz/[id]/route.js`, `lib/quiz-urinish.js`, `testlar/kimyo-0-dan/route.js`, `quiz/bank/route.js`, `lib/quiz-submit.js`, `video/track/route.js`: server vaqt chegarasi, `Serializable` `maxAttempts`, `startedAt` darvozasi, IP rate-limit, yopilishgacha `togri` kalitni yashirish, `count >= 5` + XP limitlari va `watchTime` qat’iy tekshiruvi.
  4. **DB Sxema, Milliy Sertifikat, Cron va Iqtisodiyot:**
     - `prisma/schema.prisma` + `prisma/migrations/20261220153000_xavfsizlik_yaxlitlik_indekslar/migration.sql`: `KursAudioTinglash.updatedAt`, `Certificate`/`AuditLog` `onDelete: SetNull`, 20 ta yetishmayotgan indeks va 2 ta partial unique indeks (`MsUrinish`, `TeacherStudent`).
     - `lib/milliy-sertifikat-yakunlash.js`, `admin/milliy-sertifikat/route.js`, `admin/mavsumiyhamkor/route.js`, `ustoz/vazifa/route.js`, `admin/users/route.js`, `admin/ilova-kurs/route.js`, `lib/forum.js`: 0-urinishli e’lon himoyasi, `msJavob` batch `updateMany`, `erkin` `certId` saqlash, `maxDuration = 60`, atomar `certId: null` shartli sertifikat berish, `xabarYuborKopga`, `P2003 → 409`, `forum` `take: 500`.
     - `lib/cron-ishlar.js`, `cron/yangi-kun/route.js`, `cron/ertalab/route.js`, `.github/workflows/ilova-kechki-eslatma.yml`: `cronBirMartaQulf` idempotentlik, muddati o‘tgan kod/sessiya/hikoya tozalash, `CRON_SECRET` bo‘lmaganda `exit 1`.
     - `lib/bot-tanga.js`, `bot/tanga/route.js`, `plant/route.js`, `lib/ilova-tolov.js`, `lib/laboratoriya.js`, `admin/pul/route.js`: `spendBlockedUntil` + `LabTransaction` ledger, Toshkent `plant` sanasi + `daysDiff <= 0` himoyasi, `kursAzolik.holat = 'nofaol'`, `lab.upsert` va atomar `$transaction`.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `npx prisma validate` & `npx prisma generate` → **valid**.
  - **O‘tdi:** `npm test` → **`615/615` test (`94` suite, `0` fail)**.
  - **O‘tdi:** `npx eslint` (`182` o‘zgartirilgan fayl) → **`0` errors**.
  - **O‘tdi:** `npx next build` → **`305/305` sahifa, `0` xato**.
  - **Eslatma (DB migratsiya):** `prisma/migrations/20261220153000_xavfsizlik_yaxlitlik_indekslar/migration.sql` tayyor; deploydan oldin `npx prisma migrate deploy` bilan Neon DB ga qo‘llanadi.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.


### 2026-12-20 19:55 (+05:00) — Backend & Auth Security · Bosqich 2.15 (YAKUNLANDI): Registratsiya va Autentifikatsiya chuqur auditi — barcha 36/36 topilma va «Parolni tiklash» oqimi yakunlandi

- **Tuzatilgan ishlar (36/36 topilma + yangi «Parolni tiklash / birinchi parol o‘rnatish» tizimi):**
  1. **DB Sxema va Migratsiya (`prisma/schema.prisma`, `prisma/migrations/20261220193000_registratsiya_auth_xavfsizlik/migration.sql`):**
     - `User.sessiyaVersiya`, `User.parolOrnatilgan`, `DoskaSessiya.mijozXesh`, `IlovaKirishKod.mijozXesh` va `qurilma`, yangi `ParolTiklashKod` jadvali, `Session(userId)` / `DoskaSessiya(tugaydi, amalQiladi)` indekslari va PostgreSQL case-insensitive `LOWER("email")` / `LOWER("username")` noyob indekslari qo‘shildi.
  2. **KRITIK xavfsizlik tuzatishlari (K-1..K-6):**
     - **K-1 (Pre-Account-Takeover):** Tasdiqlanmagan (`emailVerified: null`) hisoblarga Telegram ulash (`POST/PUT /api/telegram/ulash`, webhook `bogla`) taqiqlandi; `hisobniBogla` va `email_kod_tekshir` / `parolTiklashBajar` tasdiqlanmagan hisobni egallaganda barcha eski `TelegramUlanish`, `TelegramKod`, `IlovaKirishKod`, `DoskaSessiya`, `IlovaPushObuna` va `EmailTasdiq` yozuvlarini o‘chirib `sessiyaVersiya` ni oshiradi.
     - **K-2 (Telegram 1-klik Login CSRF):** `/start ilova_<token>` darhol tasdiqlamaydi — avval qurilma/IP ko‘rsatilgan inline tugma (`sayt:ilova_kirish:ok|no:<token>`) yuboriladi va faqat aniq `callback_query` tasdig‘idan so‘ng `ilovaTelegramTasdiqla` ishga tushadi.
     - **K-3 (Doska va `/ilova` QR Channel Binding):** `lib/auth-mijoz-kalit.js` orqali `HttpOnly` cookie (`jda_doska_kalit`, `jda_ilova_kalit`) va bazada SHA-256 `mijozXesh` bog‘landi; begona qurilma QR tokenni almashtira olmaydi yoki bekor qila olmaydi.
     - **K-4 (Email OTP TOCTOU):** `lib/email-tasdiq.js` da atomar `updateMany` urinish qulfi, `vaqtBoyichaTeng`, `deleteMany`, xato bo‘lganda eski kodni o‘chirmaydigan `kodYuboroq` va `POST /api/auth/tasdiqlash` rate-limiti qo‘shildi.
     - **K-5 (Doska sessiya izolyatsiyasi):** `lib/doska-himoya.js`, ildiz `proxy.js` (Next.js 16) va 12 ta shaxsiy/ijtimoiy API handlerida (`chat`, `profil/loglar`, `hamkor/*`, `friends`, `forum/posts`, `bildirishnomalar`, `ilova/kurs/push`, `profil/postlar`, `profil/hikoyalar`) `doskaTugaydi` qat’iy to‘sildi.
     - **K-6 (Umumiy qurilmada PII kesh sizishi):** `lib/profil-kesh.js` da `keshdanProfilniOl(null) -> null`, `barchaFoydalanuvchiKeshiniTozala()` va `chiqishVaKeshTozala()` barcha 8 ta `signOut()` nuqtasiga ulandi; `/profil/sozlama` foydalanuvchi almashganda formani tozalaydi.
  3. **YUQORI, O‘RTA va PAST tuzatishlar (30/30) + «Parolni tiklash»:**
     - **«Parolni unutdim / birinchi parol o‘rnatish»:** `lib/parol-tiklash.js`, `app/api/auth/parol-tiklash/route.js`, `app/(auth)/parol-tiklash/page.js`, `lib/pochta.js` (`parolTiklashXati`), `/login` va `/profil/sozlama` havolalari hamda haqiqiy `parolBor` bayrog‘i qo‘shildi.
     - **JWT, parol, lockout va IP himoyasi:** `[...nextauth]/route.js` da `ESKIRISH` `60s` (`admin` `15s`), fail-closed Google `email_verified !== true`, `change-password` uchun 60s imzolangan `sessiyaYangilaToken` (joriy brauzer uzilmaydi, boshqalari uziladi), `lib/credentials.js` da atomar eksponensial lockout + non-string + 72-bayt DoS + dummy bcrypt himoyasi, `lib/ip-cheklov.js` da `net.isIP()` va atomar PostgreSQL `ON CONFLICT` oyna reseti.
     - **Yagona validatsiya (`lib/auth-tekshiruv.js`):** 8–72 bayt parol + `bcrypt` cost `12`, band qilingan username ro‘yxati, zero-width/BiDi belgi filtri, kripto `randomInt` `userId` + `P2002` retry.
     - **Mobil Bearer, `/ilova` auth va Cron:** `lib/mobile-auth.js` + `lib/api-auth.js` + `POST /api/mobile/auth/logout` (`sessiyaVersiya` orqali 30 kunlik Bearer bekor qilish + `/api/mobile/*` da veb cookie fallback yopildi), `email_kod_yubor` da `mailNatija.yuborildi` + 60s per-email sovutish + admin OTP bloki + anti-enumeration bir xil kalitlar, `lib/cron-ishlar.js` `amalQiladi`/`parolTiklashKod`/`tugaydi: null` tuzatildi.
     - **Frontend UX:** `IlovaQrSkanerModal.jsx` 2-bosqichli qurilma tasdig‘i, `useIlovaAuthPolling.js` `try/finally` + `tgQrUrl` tozalash, `IlovaAuthEkrani.jsx` real xatolar + autofill + kichik harfli username + parol tasdig‘i + `compact` Telegram + maktab NAT avto-QR himoyasi, `/register` autofill/hydration tuzatishi, `EmailTasdiqlash.jsx` `pochtaIshlaydi: false` qo‘llovi, `/profil/layout.js` query saqlash va `useIlovaKursHolat.js` user-scoped kesh kalitlari.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `npx prisma validate` & `npx prisma generate` → **valid**.
  - **O‘tdi:** `npm test` → **`622/622` test (`95` suite, `0` fail)** — yangi `test/registratsiya-auth-audit.test.js` (`7/7`) bilan birga.
  - **O‘tdi:** `npx eslint` (`59` o‘zgartirilgan/yangi fayl) → **`0` errors**.
  - **O‘tdi:** `npx next build` → **`308/308` sahifa + `Proxy (Middleware)`, `0` xato**.
  - **Eslatma (DB migratsiyalar):** 3 ta additiv migratsiya (`20261220143000`, `20261220153000`, `20261220193000`) deploydan oldin `npx prisma migrate deploy` bilan Neon DB ga qo‘llanadi.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.


### 2026-12-20 21:20 (+05:00) — Arena Game Engine · Bosqich 2.16 (YAKUNLANDI): Barcha 5 ta Kimyo Arena o‘yinida haqiqiy yutqazish (Game Over) qoidalari

- **Bajarilgan ishlar (5/5 Arena o‘yini, DB migratsiyasiz):**
  1. **Elementlar 2048 (`lib/ilova-2048.js`, `app/api/ilova/kurs/arena-2048/route.js`, `app/ilova/kurs/arenaOyinlar.js`):**
     - `Aralashtirish` (`mixLake` / `action.t === 'x'`) va avtomatik katak o‘chirib qutqarish (`stuck()` / `stuckTekshir`) to‘liq olib tashlandi; 1 qadamli `Qaytarish` (`rewind`) faqat o‘yin faol paytida ishlaydi (`gameOver` va bosqich o‘tishida yopiladi).
     - `canMove2048` / `canMoveLake` joriy qilindi: bo‘sh katak va yonma-yon bir xil juft qolmasa, o‘yin darhol `gameOver: true` bilan yakunlanadi va **Yutqazdingiz** ekrani (`lakeOver()`) ochiladi (joriy ball, rekord, eng yuqori element, bosqich, `Qayta boshlash`, `Arenaga qaytish`).
  2. **RedOX Arena (`lib/ilova-redox.js`, `app/api/ilova/kurs/arena-redox/route.js`, `app/ilova/kurs/IlovaArena.jsx`, `app/ilova/kurs/arenaOyinlar.js`):**
     - Har tenglama uchun 1 va 2-bosqich bo‘ylab **3 ta jon (`♥♥♥`)** joriy qilindi va serverda HMAC `rxToken` bilan himoyalandi (`REDOX_MAX_JON = 3`).
     - 3-xato tekshirishda server `yutqazdi: true, qolganJon: 0` qaytaradi, keyingi urinishlar (hatto to‘g‘ri javob bilan ham) bloklanadi va klientda **Yutqazdingiz (`rxLose()`)** oynasi (0 LP, `Keyingi reaksiya`, `Boshiga`) chiqadi.
  3. **Kimyoviy krossvord (`app/ilova/kurs/arenaOyinlar.js`):**
     - Har krossvordga **3 ta tekshirish joni (`♥♥♥`)** qo‘shildi (`#cwLives`, sarlavhada ko‘rinadi, keshda saqlanadi). Xato harf topilgan har `Tekshirish` 1 jon ayiradi (bo‘sh doska yoki xatosiz tekshiruv jon olmaydi); 0 jonda kesh tozalanib **Yutqazdingiz (`cwLose()`)** oynasi ochiladi.
  4. **Kimyoviy pazl (`lib/ilova-pazl.js`, `app/api/ilova/kurs/arena-pazl/route.js`, `app/ilova/kurs/arenaOyinlar.js`):**
     - O‘lchamga mos teskari taymer qo‘shildi: `3×3` → **2 daqiqa (`120s`)**, `5×5` → **5 daqiqa (`300s`)**, `7×7` → **10 daqiqa (`600s`)**; server `+10s` tarmoq zaxirasi bilan muddatni tekshirib o‘tib ketgan topshirishlarni `yutqazdi: true` bilan rad etadi.
     - UI sarlavhasida jonli taymer (`⏱ M:SS`, oxirgi `20s` da qizil ogohlantirish) ishlaydi; `0:00` da **Vaqt tugadi · Yutqazdingiz (`pzLose()`)** oynasi chiqadi va muddati o‘tgan saqlangan urinish galereyada qayta ochilmaydi.
  5. **Sirli element (`app/ilova/kurs/arenaOyinlar.js`):**
     - **3 ta jon (`♥♥♥`)** endi faqat `Marafon`da emas, balki **`5 savol`**, **`10 savol`** va xatolarni takrorlash rejimlarida ham amal qiladi; 3-xato javobda o‘yin darhol **Yutqazdingiz · 3 ta xato** ekrani bilan yakunlanadi.
- **Dalillar (O‘tdi / xato / sinalmadi):**
  - **O‘tdi:** `npm test` → **`624/624` test (`95` suite, `0` fail)** — shu jumladan barcha 5 ta Arena o‘yinining yangi yutqazish testlari (`35/35`).
  - **O‘tdi:** `npx eslint` (`13` ta o‘zgartirilgan fayl) → **`0` errors, `0` warnings**.
  - **O‘tdi:** `npx next build` → **`308/308` sahifa + `Proxy (Middleware)`, `0` xato**.
  - **Sinalmadi:** Haqiqiy brauzerda qo‘lda vizual sinab ko‘rish.
- **Deploy holati:** Deploy qilinmadi, `git commit` / `git push` bajarilmadi.
