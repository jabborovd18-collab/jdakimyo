# JDA Kimyo — /ilova ga ko‘chish rejasi

15.12.2026 · 1-tahrir · Reja tayyor, ko‘chish boshlanmagan. [Agentlar ish jurnali](ILOVA-AGENTLAR-JURNALI.md)

**Maqsad.** Telefon va kompyuterda bitta JDA Kimyo, bitta hisob, bitta o‘rnatish. Umumiy kirish manzili `/ilova`. Kurs keyinchalik uning alohida bo‘limi bo‘ladi. O‘quvchi avvalgi ikonka, havola va hisobidan foydalanishda davom eta olishi kerak.

Ko‘chish ketma-ketligi va vazifa raqamlari shu yerda saqlanadi. Haqiqiy holat, ish egasi, to‘siqlar va qabul dalili faqat jurnalda yuritiladi. Avval [loyiha qoidalari](../AGENTS.md), [mavjud arxitektura](ILOVA-KURS-ARXITEKTURA.md), [dizayn](DIZAYN-BRIFING.md) va [bepul bosqich talablari](JDA-bepul-kirish-backend.md)ni o‘qing. Eski hujjatdagi uch kunlik sinov hozir berilmaydi.

## 1. O‘zgarmaydigan talablar

- Oddiy mobil brauzerda o‘rnatish yo‘riqnomasi va o‘rnatilgach «Ilovani ochish». Brauzerda davom etish yo‘q. O‘rnatilgan ilova va kompyuterda hisobga kirish qoladi. Telegram, QR va taklif havolasining maqsadi kirishdan keyin saqlanadi.
- Hisobga kirgach sinf va abituriyent testlari, tegishli mashqlar, duel, reyting, profil va faqat tasdiqlangan audioboblar ochiladi. Kurs, sinov, sotuv va pullik materiallar barcha o‘quvchi oynalarida yopiq. Admin kontent tayyorlashda davom etadi.
- Dastlab `/api/ilova/kurs/*`, admin API, ma’lumotlar bazasi, hisoblar, XP, urinishlar, audio tarixi va obunalar saqlanadi. Server ruxsatni tekshiradi. Eski testlarni ommaviy bepulga aylantirmang.
- Zumrad shisha, Dark Obsidian va Light Frost, o‘zbek lotin yozuvi saqlanadi. Rangli kartalarda `.jda-oq-qolsin`. O‘yinlar, sinf ligalari, diagnostika va qisqa videolar keyingi alohida loyihalar. Tayyor bo‘lmagan bo‘limga tugma chiqarilmaydi.

## 2. Manzillar va eski qurilmalar

| Hozir | Ko‘chish davrida | Yakuniy maqsad |
|---|---|---|
| /ilova/kurs | Eski kirish saqlanadi. Sinovda /ilova ham shu umumiy qobiqni ishlatadi | /ilova asosiy markaz |
| /ilova/kurs?tab=… | Amaldagi tab qiymatlarini koddan xaritalash, ortga qaytish va yangilashni tekshirish | /ilova/testlar, /ilova/duel, /ilova/reyting, /ilova/profil |
| Audio tuguni | Bitta pleyer umumiy qobiqda qoladi | /ilova/audio |
| ?tg=kirish, ?tab=profil&tg=profil | Kirish yoki profil maqsadini bir marta tiklash | /ilova yoki /ilova/profil |
| ?duel=… va /ilova/kurs/qr/[token] | Eski havolalar ishlaydi. Kodni yo‘qotmaslik, ikki marta sarflamaslik | Duelga qaytish, QR tasdiqlash |
| /ilova/kurs | Eski ikonka bilan kelgan odamni yopiq sahifaga tushirmaslik | Kurs ochilishiga alohida ruxsatdan keyin kurs muhiti |

**Muhim to‘qnashuv.** Eski ikonka ham, kelajakdagi kurs ham bir manzilni ishlatadi. Faqat URL orqali ularni har doim ajratib bo‘lmaydi. Birinchi chiqarishda oddiy `/ilova/kurs` umumiy kirish bo‘lib qoladi. Kurs uchun alohida ichki manzil yoki aniq kirish belgisini kurs ishga tushishidan oldin egasi bilan tanlang. Hozir doimiy 301/308 yo‘naltirish qo‘ymang.

## 3. Ish paketlari

Har bir qator alohida topshiriq. Bog‘liq ish auditor qabulidan keyin boshlanadi. Bir faylga bir vaqtda bitta mas’ul yozadi.

| ID | Mas’ul va bog‘liqlik | Natija va qabul sharti |
|---|---|---|
| K00 | Koordinator · birinchi | Git bazasi, mavjud o‘zgarishlar, eski yo‘llar, test va qurilma holatini qayd etadi. Yangi fayllar boshqa agent nusxasida ham borligini tekshiradi. |
| K01 | Backend va kontent egasi · K00 | Sinov muhitida ikkala bepul test turi, har duel guruhi uchun kamida 5 yaroqli savol va tasdiqlangan audiobob. Bo‘sh katalog ham sinaladi. Eski hisob, yangi hisob, admin va mehmon ruxsatlari bo‘yicha natija beradi. |
| K02 | Frontend · K00 | /ilova ni faqat sinov uchun ochadi. Eski kirish saqlanadi. Bitta holat manbai, bitta navigatsiya va bitta pleyer. Eski va yangi ekranda bir xil hisob ma’lumoti. |
| K03 | Frontend va media · K01, K02 | Testlar → duel → reyting → profil → audio tartibida bittadan ajratadi. Har safar to‘g‘ri manzil, orqaga, yangilash, audio davomiyligi va test vaqti tekshiriladi. |
| K04 | Kirish integratsiyasi · K02 | Server va UI mas’ullari Telegram, QR, duel, email va sayt tugmalarini kelishadi. Avval eski va yangi havolalarni qabul qilish, keyin yangi manzilni tarqatish. Kirishdan keyin takroriy splash yoki bosh sahifaga ikkinchi sakrash yo‘q. |
| K05 | PWA mas’uli · K03, K04 | Eski o‘rnatmadan yangilash, yangi o‘rnatish, oflayn, push, ikonka va ortga qaytish sinovlari. Takroriy ikonka yoki sessiya yo‘qolsa chiqarish to‘xtaydi. |
| K06 | Mustaqil tekshiruvchi · K01–K05 | Quyidagi qabul jadvalini to‘ldiradi. Xato bo‘lsa vazifani dalil bilan qaytaradi. Toza nusxada build va regressiyani tekshiradi. |
| K07 | Koordinator va loyiha egasi · K06 | Alohida ruxsat bilan cheklangan guruhga chiqarish, kuzatish, so‘ng umumiy tarqatish. Kursni ochish bu ruxsatga kirmaydi. |

## 4. Kodda tekshiriladigan bog‘lanishlar

- `public/ilova/kurs/manifest.webmanifest` da start_url va scope hozir /ilova/kurs, alohida id yo‘q. Eski ilovaning amaldagi identifikatorini qurilmada qayd eting. Mosligini sinamasdan id, manifest URL va start_url ni birdan almashtirmang. Avval eski ikonka saqlanishini sinang. Manifest ulanishi `app/ilova/kurs/layout.js` da.
- `app/ilova/kurs/useIlovaKursHolat.js` va `lib/ilova-push-client.js` da ro‘yxatdan o‘tish hamda mavjud worker qidiruvi eski scope bilan ishlaydi. `next.config.mjs` sarlavhasi, `public/ilova-sw.js` dagi oflayn qaytish, bildirishnoma manzili va fokusni birga tekshiring. Yangi scope aynan /ilova va ichki yo‘llarni qoplashi kerak. Admin yoki saytning qolgan qismini egallamasin. Yangi worker boshqaruvni olmasdan eskisini olib tashlamang. Foydalanuvchi ma’lumotini yalpi tozalamang. Keshlar jda-ilova-static-v4 va jda-ilova-runtime-v4 saqlanadi.
- `lib/ilova-kurs-auth.js`, `app/api/telegram/webhook/route.js`, `lib/ilova-bildirishnoma.js`, QR sahifa, sayt bannerlari va o‘rnatish videolarini tekshiring. URL dagi ruxsatli maqsadlarni saqlang. Kirish kodlarini jurnalga yozmang.
- `app/ilova/kurs/ilovaBepulBosqich.js` va `lib/ilova-bepul.js` rejimlarini solishtiring. Qobiqni almashtirish kurs ruxsatini o‘zgartirmasin. API, bot va statik fayl manzillarini global qidirib-almashtirmang.

## 5. Qabul va orqaga qaytish

| Sinov | Kutiladigan natija |
|---|---|
| Android Chrome, iPhone Safari, Windows Chrome yoki Edge | Har birida yangi o‘rnatish va eski versiyadan yangilash alohida sinaladi. Bitta ikonka, kerakli ekran, takroriy o‘rnatish talabi yo‘q. |
| Telefon brauzeri, Instagram ichki brauzeri, desktop | Tegishli o‘rnatish yo‘li, tashqi brauzerga o‘tish yoki kompyuterda kirish ishlaydi. |
| Telegram, QR, duel, push | Ilova ochiq va yopiq holatda manzil saqlanadi. Muddati o‘tgan kodga tushunarli yo‘l ko‘rsatiladi. |
| Hisob A → chiqish → hisob B | A ning profil, natija va audio tarixi B da yo‘q. Eski obuna va XP bazada saqlangan. |
| Test, audio, uzilgan aloqa | Test ikki marta baholanmaydi. Diktor va bob saqlanadi. Fon audio haqiqiy telefonda sinaladi. Qayta ulanishda xabarlar takrorlanmaydi. |
| 390×844, 320 px va desktop, ikki tema | Asosiy ekranlar oldin/keyin skrinshotlari, bosish maydoni kamida 44 px. Yuklanish va navigatsiya vaqtini bir xil qurilmada solishtiring. |

Har kod paketida `node --test test/ilova-kurs*.test.js` va `npx --no-install eslint --rule "no-undef: error" <o‘zgargan JS va JSX fayllari>`. K06 da faol dev serverdan ajratilgan toza nusxada `npm run build`. Sinov ma’lumoti, emulyator va real qurilmani alohida yozing.

**To‘xtatish.** Kirish sikli, ikki ikonka, hisob aralashishi, noto‘g‘ri ruxsat, yo‘qolgan natija yoki takroriy XP aniqlansa tarqatishni to‘xtating. K00 da belgilangan ishlaydigan qobiqni ikkala manzilda qayta yoqing. Yangi manifest yoki worker olgan qurilmani ham sinang. Faqat eski server versiyasiga qaytish yetarliligini alohida tekshiring. Baza, obuna va keshni o‘chirmang. Hodisa, versiya va qayta sinov dalilini jurnalga kiriting.
