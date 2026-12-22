# JDA Kimyo · Birinchi bosqichda faqat bepul bo‘limlar

## Amaldagi topshiriq

Hozir kurslar hech kimga ochilmaydi. Quyidagi birinchi bosqich talablari oldingi kurs narxi, sotuv va faollashtirish rejalaridan ustun. Kurslarni ishga tushirish uchun alohida tasdiq kerak.

- Telefon brauzeri o‘rnatish uchun. Hisobga kirish kompyuterda va o‘rnatilgan ilovada saqlanadi.
- Kirgan o‘quvchi sinf testlari, abituriyent testlari, shu testlar bo‘yicha duel, test reytingi va ajratilgan audioboblardan foydalanadi. Profil, saqlangan savollar va xatolar faqat shu testlarga tegishli natijalarni ko‘rsatadi.
- Kurs katalogi, narxlar, sotuv, ariza, yangi sinov, video, PDF, daftar tekshiruvi, kurs testlari va kurs reytingi o‘quvchi ilovasida yopiq. Shu jumladan eski obunali, sinovdagi va admin hisobining o‘quvchi oynasida ham. Admin panelidagi kontent tayyorlash vositalari saqlansin.
- Obunalar, progress, urinishlar, tarix va XP o‘chirilmasin. Mavjud huquqlarni bazadan olib tashlamasdan serverda vaqtinchalik cheklov kiriting. Keshdan kelgan eski javoblar va ochilgan media havolalarini ham hisobga oling.
- Frontendda app/ilova/kurs/ilovaBepulBosqich.js ichidagi FAQAT_BEPUL yoqilgan. Bu faqat ko‘rinish. Serverda ruxsat alohida tekshirilmaguncha ommaviy chiqarishga tayyor emas.

## Frontend bilan kelishuv

1. holat.testlar[].testTuri faqat sinf yoki abituriyent. Sinf uchun sinf maydoni son. Kursga bog‘langan video, PDF va dars qulfi bo‘lgan testlarni bepul ro‘yxatga qo‘shmang. Belgisiz eski testlarni bepulga aylantirmang. Savol, javob topshirish, mashq va tahlilda ham shu ruxsatni tekshiring.
2. holat.audiolar faqat egasi bepul deb belgilagan faol boblarni qaytarsin. Ularning qulflangan qiymati false, kursId qiymati kursDaraxti ichidagi audio tugun id siga teng bo‘lsin. Fayl, diktor ovozlari va progress uchun ham shu cheklov ishlasin.
3. Duel ro‘yxatidagi kurslar[] elementlarida id, nomi va testTuri bo‘lsin. Guruh id si duel.kursId bilan mos bo‘lsin. Kod orqali qo‘shilish, kutish, tasodifiy raqib, faol duel va tarixda yopiq guruhlar qatnashmasin. Ikki ishtirokchining huquqini tekshiring.
4. Reytingda so‘ralgan bepul testId uchun tanlanganTest.id va mavzuReyting.top5 qaytsin. Pullik kurslar statistikasi, mukofot va XP va’dalari qo‘shilmasin.
5. Android, iOS va kompyuterda yangi hisob, eski obuna, sinov, admin, bo‘sh katalog va oflayn holatlarni tekshiring. Sinf testi, abituriyent testi, duel, audio va reytingni haqiqiy ma’lumot bilan sinang.

## Muhandis uchun topshirish qaydi · 15.12.2026

### Mahsulot va vazifalar chegarasi

JDA Kimyo birinchi bosqichda bepul o‘quv ilovasi sifatida ishga tushadi. O‘quvchi ilovani o‘rnatadi, hisobiga kiradi va bepul test, duel yoki audiobobni tanlaydi. Kirishdan oldin sayt, o‘rnatish va hisobga kirish videolari ochiq qoladi. Pullik darslar bilan ushbu ommaviy yo‘riqnomalarni aralashtirmang.

Dizayn tomoni qurilmaga mos o‘rnatish kartasi, Android, iPhone va Windows videolari, kirish oynasi va bobli yordam videosiga javob beradi. Server tomoni hisob, ruxsat, kontent, natijalar, media va admin boshqaruviga javob beradi. Javob shaklini o‘zgartirish zarur bo‘lsa, oldingi va yangi JSON misolini avval kelishing. UI fayllari, splash, ikonka, videolar va xizmat ishchisining kesh nomlarini o‘zgartirmang.

### Kod ko‘rigida ko‘rilgan joylar

Bu mahalliy kod ko‘rigi. Jonli bazadagi ruxsatlar yoki serverdagi yakuniy natija tasdiqlanmagan.

| Joy | Kuzatuv | Topshiriq |
| --- | --- | --- |
| app/ilova/kurs/ilovaBepulBosqich.js | FAQAT_BEPUL ekranda testTuri va qulflangan qiymatlari bilan ro‘yxatni filtrlaydi | Javobni jo‘natishdan oldin serverning o‘zida tarkibni chegaralang. |
| app/api/ilova/kurs/holat/route.js | sinovHuquqi hisoblanadi, faolKurslar va sinovDarsChegarasi ishlatiladi | Mehmon, obunasiz va eski hisoblar uchun haqiqiy javobni tekshiring. Obunasiz hisob bepul bo‘limlarga o‘tsin. |
| app/api/ilova/kurs/sinov/route.js | Sinov yaratish va Telegramga xabar yuborish yo‘li mavjud | Bepul bosqichda yangi sinov, yozuv va xabar yaratilmasligini test bilan tasdiqlang. |
| app/api/ilova/kurs/test/route.js va duel/route.js | Kurs va sinovdagi dars chegaralariga bog‘liqlik mavjud | Bepul savollarni ikkala foydalanuvchi uchun ham toifasi bo‘yicha ajrating. |
| app/api/ilova/kurs/audio/route.js | Diktor tanlash bor. O‘qish va progress yozishda sinov chegarasi tekshiriladi | Bob ruxsati barcha ovozlarga tatbiq etilsin. Mavjud diktor nomlari va progress saqlansin. |
| app/api/ilova/kurs/auth/route.js, lib/ilova-kurs-auth.js | Telegram, pochta kodi, ro‘yxat va QR amallari bor | Mavjud oqimlarni yakunigacha sinang, takroriy hisob ochilishini tekshiring. |

### Ish tartibi va qabul mezonlari

**P0 · Ommaviy ochishdan oldin**

1. Serverda bepul bosqich uchun yagona qoida qo‘llang. Mehmonga o‘quv materiali berilmasin. Hisobga kirgan o‘quvchi bepul bo‘limlarga obunasiz kira olsin. Eski obuna, adminning o‘quvchi oynasi yoki saqlangan havola kursni ochmasin. Adminning kontent tayyorlash ish jarayoni saqlansin. Narx va uch kunlik sinov ko‘rsatilmasin. Kelajakdagi 50 000 so‘m har chorak uchun, hozir sotuv boshlanmaydi.
2. Bosh sahifa, testni boshlash, javobni saqlash, yakunlash, tahlil, mashq, saqlangan savollar, reyting va duel bir xil bepul ro‘yxatdan foydalansin. Toifasi noma’lum test yopiq qolsin. Javob qayta yuborilganda urinish yoki XP takrorlanmasin. Bo‘sh katalogda bo‘sh ro‘yxat chiqsin.
3. Audio uchun kontent egasi tasdiqlagan boblar ro‘yxatini oling. Tasdiq bo‘lmasa bobni ochmang. Admin bepul belgisi, faollik va diktor ma’lumotini boshqara olsin. Ovoz almashganda bob almashmasin. Boshqa hisobga o‘tilganda avvalgi hisobning natijalari yoki ovoz tarixi ko‘rinmasin.
4. Telegramda yangi va oldin bog‘langan hisobni tekshiring. Botda «Boshlash»dan keyin kirishni boshlagan sahifa tasdiqni olsin. Qaytishda qayta splash, ikkinchi hisob yoki o‘rnatish oynasiga aylanish kuzatilsa, qaysi qurilma, brauzer va qadamda ekanini yozing. Parol, pochta kodi, yangi hisob va telefon orqali kompyuterga QR yoki olti xonali kod bilan kirishni sinang. Pochta va QR kodlarining muddati o‘tishi, bekor qilish va qayta urinishni tekshiring.
5. Telefon brauzeri, o‘rnatilgan ilova va kompyuterni alohida sinang. Tarmoq uzilganda qayta urinish ma’lumotni ikki marta yozmasin. UI bir xil xabarni ko‘paytirmasligi uchun amal, holat va foydalanuvchiga tushunarli izoh qaytaring. Nom, parol, tasdiq kodi va tokenlarni hisobotga kiritmang.

**P1 · Boshqaruv va kuzatuv**

- Admin panelda 1 000 dan ortiq o‘quvchini sahifalab ko‘rish, izlash va toifa bo‘yicha saralashni tekshiring. Har o‘quvchining kirish usuli, oxirgi faol vaqti, test urinishlari, duel, audio progressi va murojaatlari faqat vakolatli administratorga ko‘rinsin. Ma’lumot yetishmasa bo‘sh qiymatni nol bilan almashtirmang.
- Server javobi sekinlashgan holat, bo‘sh ro‘yxat, aloqaning uzilishi va hisobdan chiqib qayta kirish uchun takrorlanuvchi sinov qo‘shing. Haqiqiy o‘quvchining natijalarini o‘zgartirmang.
- Avvalgi va yangi holat, o‘zgargan fayllar, test natijalari, ochiq qolgan savollar va orqaga qaytish rejasini topshiring. Har bandga «o‘tdi», «xato», «sinovdan o‘tmadi» belgilaridan birini va dalilni yozing. Dizaynga ta’sir qiladigan o‘zgarishlarni oldindan xabar qiling. Deploy qilmang.

## Backend muhandisiga prompt

Avval AGENTS.md va ushbu hujjatning birinchi bosqichini o‘qing. Hozir barcha foydalanuvchilar uchun kurslarni serverda vaqtincha yoping. Faqat hisobga kirganlarga bepul sinf va abituriyent testlari, mos duel, reyting, mashqlar va tanlangan audioboblarni ulang. Oldingi obuna va tarixni saqlang. Frontendni o‘zgartirmang. Qaysi boblar bepul ekanini taxmin qilmang. Ijobiy va salbiy ruxsat testlari, aniqlangan kamchiliklar va ishga tushirishga tayyorlikni yozing. Deploy qilmang.

---

## Ikkinchi bosqich uchun arxiv · hozir amalga oshirilmaydi


## Tasdiqlangan talablar · 14.12.2026

- Mobil brauzerda faqat o‘rnatish sahifasi qoladi. O‘rnatilgach “Ilovani ochish” tugmasi va bosh ekrandan kirish yo‘li ko‘rsatiladi. Kompyuter va o‘rnatilgan ilovada hisobga kirish saqlanadi. Telegram tasdiqlash va duel havolalarini o‘rnatilgan ilovaga uzatishni alohida sinang.
- Bepul bo‘limlar faqat hisobga kirgandan so‘ng ishlaydi. Sinf va abituriyent testlari hamda shu testlar asosidagi duellar bepul. Audiokitoblarning faqat belgilangan qismi ochiq. Hamma bobga avtomatik ruxsat bermang. Qaysi boblar ochiqligini kontent egasi belgilaydi.
- Har bir chorak 50 000 so‘m. Tasdiqlash mavjud admin oqimi orqali. Narxni katalog, ariza va to‘lov oynasida bir xil qaytaring. Faqat tegishli chorak darslari va kurs testlari ochilsin. Mavjud dars shartlarini saqlang.
- Yangi 3 kunlik sinov berilmaydi. /api/ilova/kurs/sinov orqali ham yangi sinovni to‘xtating. Eski faol ruxsatlar va o‘quvchi tarixi o‘chirib yuborilmasin.

## Interfeys hozir kutayotgan ma’lumotlar

- holat.obunaliRuxsat bepul bob yoki test hisobiga true bo‘lib ketmasin. Kursi bor hisobda darsni davom ettirish saqlansin.
- holat.testlar[].testTuri qiymati sinf, abituriyent yoki kurs. Belgisiz eski yozuvni interfeys kurs deb oladi. Amaldagi id, haqiqiyHolat.ochiq, darsQulflangan va urinish maydonlarini saqlang. Sinf raqamini sinf maydonida son sifatida, mavzu nomini mavzuNomi maydonida bering. urinishXp qiymatini aniq yuboring. Bepul testga pullik dars shartlarini bog‘lamang.
- holat.kursDaraxti ichidagi audio tugun id si va holat.audiolar[].kursId mos bo‘lsin. Har bir bobda qulflangan aniq boolean bo‘lsin. Bepul bobni ko‘rsatish uchun kursga to‘liq a’zolik yozmang. Qulflangan bobning fayl manzili uzatilmasin.
- Duel ro‘yxatida mavjud kurslar[] shakli saqlansin. Har bir id va nomi testlar guruhini aniqlasin. Yaratish va qidirishdagi kursId shu guruhga mos bo‘lsin. XP, limitlar va TOP-5 bo‘yicha yangi qoida tasdiqlanmagan.

## O‘quvchi yo‘li

1. Telefon brauzeridagi oddiy /ilova/kurs havolasida faqat o‘rnatish yo‘riqnomasi ko‘rinadi. O‘rnatish tugaganda yoki foydalanuvchi uni bekor qilganda brauzerda darslar ochilib ketmasin.
2. O‘rnatilgan ilovada bepul foydalanuvchi ochiq audioboblar va alohida testlarni topadi. Kurs kartasida qulf va har chorak uchun 50 000 so‘m narx ko‘rinadi. Kursi ochilgan o‘quvchi o‘z darslarini davom ettira oladi.
3. Testlar uch guruhga ajratiladi. Bular kurs testlari, sinf testlari va abituriyentlar uchun chuqurlashtirilgan testlar. Duel ham shu savollar bazasidan foydalanadi.

## Hozirgi kodda aniqlangan bog‘liqliklar

| Joy | Hozirgi holat | Kerakli ish |
| --- | --- | --- |
| app/ilova/kurs/IlovaKursIlova.jsx va IlovaModallarQobiq.jsx | appinstalled hodisasi, yopish tugmasi va fonni bosish yo‘riqnomani yopadi | Dizayn tomoni alohida o‘rnatish sahifasini boshqaradi. Telegram qaytishi, QR va duel takliflari uchun yo‘nalishlarni kelishish kerak |
| app/api/ilova/kurs/holat/route.js | kirishRuxsati va obunaliRuxsat alohida hisoblanadi | Bepul audio yoki test ochilishi pullik kurs huquqini bermasin. Har bir bo‘lim uchun mavjudlik, ochiqlik va qulf sababini qaytaring |
| app/api/ilova/kurs/audio/route.js | Tinglash va progressni saqlashda kurs a’zoligi tekshiriladi | Bepul audio ro‘yxati, ijro, davom ettirish va progress uchun bir xil ruxsat qoidasini ishlating. Nashr qilinmagan boblarni yopiq qoldiring |
| app/api/ilova/kurs/test/route.js | Mavjud testlar kurslar bilan bog‘langan | Test turini va kirish huquqini alohida saqlang. Eski kurs testlarini avtomatik bepulga o‘tkazmang |
| app/api/ilova/kurs/duel/route.js | Savollar kurs bo‘yicha olinadi | Ikkala ishtirokchiga ham ochiq bo‘lgan tanlangan guruhdan savol oling. Tasodifiy raqib va kod orqali ulanishda bir xil qoidani qo‘llang |

## Frontend bilan kelishiladigan javoblar

- Har bir kurs uchun haqiqiy narx, amal doirasi, faollashtirish holati va ruxsat sababini bering. Admin tasdig‘ini kutayotgan o‘quvchiga takroriy ariza taklif qilinmasin.
- Test guruhi uchun barqaror identifikator, nom, sinf yoki mavzu, ochiq testlar soni va duelga yetarli savol borligini qaytaring. Bo‘sh katalog va yopiq katalogni farqlang.
- Bepul test yoki duelning kurs XP, TOP-5 va reytingga ta’sirini alohida kelishing. Tasdiqqacha yangi bonus va’da qilinmasin.
- O‘rnatish sahifasi interfeysga tegishli. Pullik materiallar uchun ruxsatni server har bir so‘rovda tekshirishi kerak.

## Qabul sinovlari

- Bepul hisobda audio tinglash, boshqa bo‘limga o‘tish, qayta kirib tinglashni davom ettirish. Pullik video, PDF va masala yopiq qoladi.
- Faqat bitta kursga yozilgan hisobda o‘sha kurs ochiq, boshqa pullik kurs yopiq. Bir nechta kursi bor hisobda avvalgi progress saqlanadi.
- Admin tasdiqlaganda, muddat tugaganda va hisob almashtirilganda ro‘yxat hamda amaldagi ruxsat mos keladi.
- Duelda ikki tomonning huquqi farq qilsa yoki savollar yetishmasa, boshqa yopiq guruhdan savol qo‘shilmaydi. Foydalanuvchiga sabab va keyingi qadam qaytariladi.
- Android Chrome, iOS Safari va ichki brauzerda oddiy havola, o‘rnatishni bekor qilish, o‘rnatish tugashi va bosh ekran belgisidan qayta kirish alohida tekshiriladi.


