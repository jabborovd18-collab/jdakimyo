# JDA Kimyo — Native Android APK (Kotlin + Jetpack Compose + C++ NDK) Brifingi

Ushbu hujjat **JDA Kimyo** yopiq kurslar platformasi (`/ilova/kurs`) uchun **qisman C++ (Android NDK / JNI)** bilan yoziladigan rasmiy Android `.apk` ilovasini noldan quradigan AI muhandis uchun tayyorlandi.

> **Boshlashdan oldin:** Albatta [AGENTS.md](../AGENTS.md) va [ILOVA-KURS-ARXITEKTURA.md](./ILOVA-KURS-ARXITEKTURA.md) fayllarini o‘qing.

---

## 1. Hozirgi Holat va Muhit (Tekshirilgan Faktlar)

1. **Asosiy Backend va Web PWA (`D:\Projects\jda-kimyo`):**
   - Next.js 16 (App Router) + Prisma 5 + PostgreSQL (Neon) + Cloudflare R2 (video) + Vercel Blob (PDF/rasmlar).
   - `kimyo-0-dan-1-chorak`, `kimyo-0-dan-2-chorak` va `organik-kimyo-1-chorak` kurslari barcha video, PDF, test banklari (`40` tadan `20` ta) va masalalari bilan bazaga yuklangan.
   - **Eski Expo ilova (`D:\Projects\jda-kimyo-mobile`):** Avvalgi Expo/React Native loyiha faqat eski `/api/mobile/*` umumiy test/forum uchundir; yangi Kotlin + C++ NDK ilovasi **alohida native papkada** (`D:\Projects\jda-kimyo-android`) quriladi.
2. **Kompyuterdagi Android muhiti (2026-12-06 holati):**
   - Hozircha bu Windows mashinada `java`, `cmake`, `ninja`, `adb`, `gradle`, `android` CLI va `%LOCALAPPDATA%\Android\Sdk` **o‘rnatilmagan**.
   - Shuning uchun **0-bosqich** — JDK 17+, Android SDK (`platforms;android-35`, `build-tools`), **Android NDK (Side-by-side)** va **CMake** ni o‘rnatishni foydalanuvchi bilan birga tekshirish va yo‘lga qo‘yish.

---

## 2. Qat’iy Arxitektura Qoidalari

1. **Server — Yagona Hakam (`AGENTS.md` §2):**
   - XP hisoblash, `3×80%` kalit qulfi, `ixtiyoriy` (`+ Maxsus`) darslarni o‘tkazish, 24 soatlik TOP-5, 1v1 Duel natijasi, masala tekshiruvi (`v1`) va obuna ruxsati **faqat serverda** (`https://www.jdakimyo.uz/api/ilova/kurs/*`) hal qilinadi.
   - C++ kodi client tomonda hech qachon XP yoki ruxsat qarorini o‘zboshimchalik bilan bermaydi.
2. **Til va Ikonkalar:**
   - Barcha UI matnlar va kod izohlari **faqat o‘zbek tilida (lotin yozuvi)**. Kirill harflari ishlatilmaydi.
   - UI da emoji o‘rniga vektor ikonkalar va Compose Canvas / SVG / 3D aktivlar ishlatiladi.
3. **Ikki Fon va Estetika:**
   - `Dark Obsidian` (`#04090d` fon, `#10b981` zumrad, `#06b6d4` sian) + `Light Frost` (`#e7f3fb` fon, `#059669` zumrad).

---

## 3. C++ (Android NDK / JNI) Qatlami Nimani Bajaradi?

Loyiha `Kotlin + Jetpack Compose` UI hamda `app/src/main/cpp/` ichidagi **C++20 (`CMakeLists.txt`, `arm64-v8a` + `armeabi-v7a`)** native kutubxonasidan (`libjda_native.so`) iborat bo‘ladi:

1. **Xavfsizlik va Anti-pirat Himoya (`jda_shield.cpp`):**
   - APK imzo (signing certificate) hash tekshiruvi va anti-tamper nazorati.
   - Debugger / `Frida` / emulator / `ptrace` muhitini aniqlash.
   - Yopiq video va oflayn PDF/daftar keshlari uchun native kalit boshqaruvi hamda `WindowManager.LayoutParams.FLAG_SECURE` bilan integratsiya (skrinshot/yozib olishdan himoya).
2. **Oflayn Kimyo Yadro Hisoblagichi (`jda_kimyo.cpp`):**
   - Elementlar davriy jadvali ma’lumotlari, aniq **molyar massa ($M$)** hisobi (`CO` ≠ `Co` element registri qoidasi bilan), oddiy formula parser va reaksiya koeffitsiyentlarini tezkor hisoblash (nol kechikish bilan JNI orqali Compose ekraniga uzatish).
3. **Tezkor Media / Masala Daftar Siqish (`jda_media.cpp`):**
   - O‘quvchi daftarga yechgan masalani kameradan olganda yuklashdan oldin tez o‘lcham moslash va siqish.

---

## 4. Backend API Ulanishi va Zarur Bridge (`D:\Projects\jda-kimyo`)

### Mavjud autentifikatsiya holati (Muhim!)
- `D:\Projects\jda-kimyo\lib\mobile-auth.js` ichida **tayyor NextAuth-mos JWT tizimi** (`issueMobileToken`, `readBearerToken`, `MOBILE_TOKEN_MAX_AGE = 30 kun`) allaqachon mavjud.
- `/api/mobile/auth/login` (`POST { login, password }`) hozirdan `Authorization: Bearer <token>` qaytaradi.
- **LEKIN** asosiy kurs API lari (`app/api/ilova/kurs/*.js`: `holat`, `video`, `qollanma`, `test`, `masala`, `mashq`, `duel`, `reyting`, `profil`, `sinov`, `tolov`, `push`, `elon/tasdiq`, `audio`) **hozircha faqat `getServerSession(authOptions)` (brauzer cookie)** ni o‘qiydi!

### APK chatining backenddagi birinchi vazifasi
1. `D:\Projects\jda-kimyo\lib\` da Cookie **YOKI** `Authorization: Bearer <token>` (`readBearerToken`) orqali foydalanuvchini qaytaradigan yagona `ilovaUserOl(request)` helper yaratish va barcha `/api/ilova/kurs/*` route’larda `getServerSession` o‘rniga ulash (veb PWA cookie ishlashi 100% saqlanadi).
2. `/api/ilova/kurs/auth` (Telegram 1-bosish / Email OTP / QR) tasdiqlanganda mobil so‘rov uchun ham `issueMobileToken(user)` (`Bearer` token) qaytarish endpoint/bayrog‘ini qo‘shish.
3. Har o‘zgarishdan keyin `D:\Projects\jda-kimyo` da `node --test test/ilova-kurs*.test.js` (`52/52`) buzilmaganini tekshirish.

### Asosiy Kurs Endpointlari (`/api/ilova/kurs/*`)
| Endpoint | Vazifasi |
|---|---|
| `GET /holat` | Profil, kurslar daraxti (`7` toifa), `darsZanjirlari`, obuna holati, sinov huquqi, e’lonlar, XP/reyting |
| `GET/POST /video` | R2 **20 daqiqalik Imzolangan URL** olish va anti-cheat wall-clock progress qayd etish |
| `GET /qollanma` | Vercel Blob PDF qo‘llanmani ruxsat nazorati bilan olish |
| `GET/POST /test` | Mavzu testi boshlash (`40` bankdan `20` ta), auto-save, serverda yakunlash (`3×80%`) |
| `GET/POST /masala` | Masala darsi, daftar rasm yuklash, Gemini/v1 baholash (`majburiy` va `ixtiyoriy` `+ Maxsus`) |
| `GET/POST /mashq` | `Xatolar ustida` va `Saqlangan` savollar mashqi |
| `GET/POST /duel` | Jonli 1v1 Kimyo Dueli (navbat / 6-belgili kod / `45s` savollar / `+15 XP`) |
| `GET /reyting` | Mavzu 24s TOP-5 (`+100 XP` gacha) va Umumiy Kurs XP |
| `POST /profil`, `POST /sinov`, `POST/DELETE /push`, `POST /tolov` | Profil tahriri, 3 kunlik sinov, FCM/Push, to‘lov cheki/Click/Payme |

---

## 5. Bosqichma-bosqich Qurilish Rejasi

- **0-bosqich (Muhit):** Windows’da JDK 17+, Android SDK, NDK, CMake borligini tekshirish va o‘rnatish; kerakli CLI/SDK tayyor bo‘lgach davom etish.
- **1-bosqich (Karkas + C++ NDK):** `D:\Projects\jda-kimyo-android` loyihasini yaratish (`Kotlin` + `Compose Material 3` + `CMakeLists.txt` + `libjda_native.so`), JNI bog‘lanishini sinash va birinchi **Debug APK** yig‘ish.
- **2-bosqich (Backend Bearer Auth + Kirish):** `jda-kimyo` dagi `/api/ilova/kurs/*` ga `Bearer` token ko‘prigini qo‘shish (`EncryptedSharedPreferences` bilan saqlash), Telegram 1-bosish / Login / Email OTP kirish ekranlarini qurish.
- **3-bosqich (Asosiy + Dars yo‘lagi + ExoPlayer):** Kurs daraxti, `Dars yo‘lagi` (`ixtiyoriy` `+ Maxsus` belgisi bilan), **Media3/ExoPlayer** da R2 video (tezlik, wall-clock progress, `FLAG_SECURE`) va native PDF ko‘ruvchi.
- **4-bosqich (Test, Masala, Duel, Reyting, Profil):** 20 talik test, C++ rasm siqish + daftar topshirish, 1v1 Duel, TOP-5 shohsupa, Profil + oflayn C++ kimyo hisoblagichi.
- **5-bosqich (Qalqon + Release APK):** `jda_shield.cpp` himoya tekshiruvlari, R8/ProGuard va imzolangan `.apk` chiqarish.
