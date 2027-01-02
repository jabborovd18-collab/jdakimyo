// components/Ikon.jsx
//
// SVG IKONKALAR — v3.0.0 dan boshlab emoji o'rniga.
//
// NEGA EMOJIDAN VOZ KECHILDI. Emoji uch sababga ko'ra interfeys belgisi
// sifatida yaroqsiz:
//   1) har bir tizimda boshqacha chiziladi (Windows'dagi 🔬 Android'dagi
//      🔬 ga o'xshamaydi) — ya'ni dizaynni nazorat qilib bo'lmaydi;
//   2) rangi qattiq yozilgan, sahifa foni o'zgarganda moslashmaydi;
//   3) o'lchami shrift bilan bog'liq, chiziq qalinligi esa umuman yo'q —
//      yonidagi matn bilan optik jihatdan hech qachon tenglashmaydi.
//
// Bu yerdagilar `currentColor` bilan chiziladi va `stroke-width` bitta:
// shuning uchun ular fon almashganda o'zi moslashadi va yonma-yon
// turganda bir oilaga o'xshaydi.
//
// Barchasi 24×24 to'rda, faqat chiziq (fill yo'q) — Lucide uslubida
// qo'lda yozilgan.

const YOLLAR = {
  // ─── Navigatsiya va boshqaruv ───
  qidiruv: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6" />
    </>
  ),
  menyu: <path d="M4 7h16M4 12h16M4 17h16" />,
  yopish: <path d="M6 6l12 12M18 6L6 18" />,
  ong: <path d="M5 12h13m-5-6 6 6-6 6" />,
  chap: <path d="M19 12H6m5-6-6 6 6 6" />,
  qosh: <path d="M12 5v14M5 12h14" />,
  tahrir: (
    <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
  ),
  qalam: (
    <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
  ),
  ulashish: (
    <>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </>
  ),
  taqvim: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </>
  ),
  sozlama: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </>
  ),
  nusxa: (
    <>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </>
  ),
  filtr: (
    <>
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
    </>
  ),
  orin: (
    <>
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.45 1-1 1H8c-.55 0-1 .45-1 1v1c0 .55.45 1 1 1h8c.55 0 1-.45 1-1v-1c0-.55-.45-1-1-1h-1c-.55 0-1-.45-1-1v-2.34" />
      <path d="M18 4H6v7a6 6 0 0 0 12 0V4z" />
    </>
  ),
  // Uch nuqta — qo'shimcha amallar menyusi
  kop: (
    <>
      <circle cx="5.5" cy="12" r="1.3" />
      <circle cx="12" cy="12" r="1.3" />
      <circle cx="18.5" cy="12" r="1.3" />
    </>
  ),
  // Xabar yuborish. `telegram` ham qog'oz samolyot, lekin u BRENDNI
  // bildiradi (bot, kanal havolalari) — bu esa amalni. Ikkisi bir xil
  // ikonka bo'lsa, "yuborish" tugmasi Telegramga olib boradiganday
  // ko'rinardi.
  jonat: (
    <>
      <path d="M21 4 3 11.2l6.6 2.6L20.4 5.2z" />
      <path d="m9.6 13.8 2.7 6.4L21 4" />
    </>
  ),
  ochir: (
    <>
      <path d="M4.5 7h15" />
      <path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7" />
      <path d="M6.5 7.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4L17.5 7.5" />
    </>
  ),
  bayroq: (
    <>
      <path d="M6 21V4" />
      <path d="M6 4.8c4-2 8 2 12 0v8c-4 2-8-2-12 0z" />
    </>
  ),
  taqiq: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m6 6 12 12" />
    </>
  ),
  past: <path d="m6 9 6 6 6-6" />,
  tepa: <path d="m18 15-6-6-6 6" />,
  javob: (
    <>
      <polyline points="9 14 4 9 9 4" />
      <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
    </>
  ),
  qayta: (
    <>
      <path d="M20 7v5h-5" />
      <path d="M18.2 16.5A8 8 0 1 1 19.5 9" />
    </>
  ),
  yangilash: (
    <>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </>
  ),
  vaqt: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.2 2" />
    </>
  ),
  fayl: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v5h5M12 11v6m-2.5-2.5L12 17l2.5-2.5" />
    </>
  ),
  tashqi: <path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4" />,
  hujjat: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v5h4M9 12h6M9 16h4" />
    </>
  ),
  royxat: (
    <>
      <rect x="8" y="3" width="8" height="3.5" rx="1" />
      <path d="M16 4.5h2a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2h2" />
      <path d="M8.5 11.5h7M8.5 15.5h5" />
    </>
  ),
  panjara: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  chopEt: (
    <>
      <path d="M6 9V3.5h12V9" />
      <path d="M6 17H4.5A2 2 0 0 1 2.5 15v-4a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H18" />
      <rect x="6" y="14" width="12" height="6.5" rx="1" />
    </>
  ),
  havola: (
    <>
      <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </>
  ),
  saqlash: (
    <>
      <path d="M19 20.5H5a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2h11l5 5v10a2 2 0 0 1-2 2z" />
      <path d="M17 20.5v-7H7v7" />
      <path d="M7.5 3.5v4.5h7V3.5" />
    </>
  ),
  ilova: (
    <path d="m21.44 11.05-9.19 9.19a5.5 5.5 0 0 1-7.78-7.78l9.19-9.19a3.67 3.67 0 0 1 5.19 5.19l-9.2 9.19a1.83 1.83 0 0 1-2.59-2.59l8.48-8.48" />
  ),
  toj: (
    <>
      <path d="M4.5 15 3 7.5 8.5 11 12 5l3.5 6L21 7.5 19.5 15z" />
      <path d="M4.5 18.5h15" />
    </>
  ),

  // ─── Holat ───
  qulf: (
    <>
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15" r="1.2" />
    </>
  ),
  ochiq: (
    <>
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 7.7-1.5" />
      <circle cx="12" cy="15" r="1.2" />
    </>
  ),
  belgi: <path d="m5 12.5 4.5 4.5L19 7.5" />,

  // ─── Fanlar va o'quv ───
  atom: (
    <>
      <circle cx="12" cy="12" r="2.2" />
      <ellipse cx="12" cy="12" rx="10" ry="4.4" />
      <ellipse cx="12" cy="12" rx="10" ry="4.4" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="10" ry="4.4" transform="rotate(120 12 12)" />
    </>
  ),
  chaqmoq: (
    <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
  ),
  mikroskop: (
    <>
      <path d="M6 18h8M3 22h18M14 22a7 7 0 1 0 0-14h-1" />
      <circle cx="9" cy="8" r="2" />
      <path d="M9 10v8M12 6l3-3 2.5 2.5-3 3" />
    </>
  ),
  harorat: (
    <>
      <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" />
      <circle cx="11.5" cy="17.5" r="2" fill="currentColor" />
    </>
  ),
  nurlar: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12" />
    </>
  ),
  magnit: (
    <>
      <path d="M4 14v-4a8 8 0 0 1 16 0v4M4 10h5M15 10h5M4 14h5M15 14h5" />
    </>
  ),
  tomchi: (
    <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
  ),
  kristall: (
    <>
      <path d="M6 3h12l4 6-10 12L2 9z" />
      <path d="M2 9h20M10 3l-4 6 6 12 6-12-4-6" />
    </>
  ),
  tolqin: (
    <path d="M2 12s3-7 6-7 6 14 8 14 6-7 6-7" />
  ),
  plazma: (
    <>
      <path d="M12 2c1.5 3 4 5 4 8a4 4 0 1 1-8 0c0-3 2.5-5 4-8z" />
      <path d="M12 12a1.5 1.5 0 0 0 0 3 1.5 1.5 0 0 0 0-3z" />
    </>
  ),
  yadro: (
    <>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="8" strokeDasharray="3 3" />
      <circle cx="12" cy="4" r="1.5" />
      <circle cx="20" cy="12" r="1.5" />
      <circle cx="12" cy="20" r="1.5" />
      <circle cx="4" cy="12" r="1.5" />
    </>
  ),
  kitob: (
    <>
      <path d="M5 4h9a3 3 0 0 1 3 3v13a2.5 2.5 0 0 0-2.5-2.5H5z" />
      <path d="M5 4v13.5" />
      <path d="M17 7h2v13H7.5" />
    </>
  ),
  kolba: (
    <>
      <path d="M9.5 3v6.2L4.6 17.6A2 2 0 0 0 6.3 20.6h11.4a2 2 0 0 0 1.7-3L14.5 9.2V3" />
      <path d="M8 3h8" />
      <path d="M7.2 14.5h9.6" />
    </>
  ),
  tajriba: (
    <>
      <path d="M14.5 3.5 20 9" />
      <path d="M15.5 4.5 5.5 14.5a2.48 2.48 0 0 0 3.5 3.5l10-10" />
      <path d="M9 11h7" />
    </>
  ),
  shamol: (
    <>
      <path d="M3 8h8.5a2 2 0 1 0-2-2" />
      <path d="M3 12h15a2.5 2.5 0 1 0-2.5-2.5" />
      <path d="M3 16h10.5a2 2 0 1 1-2 2" />
    </>
  ),
  hisob: (
    <>
      <rect x="4" y="2.5" width="16" height="19" rx="2" />
      <rect x="8" y="6" width="8" height="3.5" rx="0.6" />
      <path d="M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01M16 17h.01" />
    </>
  ),
  jadval: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9.5h18M3 14.5h18M9 9.5V20M15 9.5V20" />
    </>
  ),
  tarozi: (
    <>
      <path d="M12 3v18M7 21h10" />
      <path d="M4 7h16" />
      <path d="m6 7-2.5 6h5zM18 7l-2.5 6h5z" />
      <path d="M3.5 13a2.5 2.5 0 0 0 5 0M15.5 13a2.5 2.5 0 0 0 5 0" />
    </>
  ),
  rasm: (
    <>
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </>
  ),
  kamera: (
    <>
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </>
  ),
  skaner: (
    <>
      <path d="M4 8V6a2 2 0 0 1 2-2h2" />
      <path d="M16 4h2a2 2 0 0 1 2 2v2" />
      <path d="M20 16v2a2 2 0 0 1-2 2h-2" />
      <path d="M8 20H6a2 2 0 0 1-2-2v-2" />
      <rect x="8" y="8" width="3" height="3" rx="0.6" />
      <rect x="13" y="8" width="3" height="3" rx="0.6" />
      <rect x="8" y="13" width="3" height="3" rx="0.6" />
      <path d="M13 13h3v3h-1.5" />
    </>
  ),
  mikrofon: (
    <>
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </>
  ),
  ovoz: (
    <>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m10.5 9.3 4.6 2.7-4.6 2.7z" />
    </>
  ),
  quiz: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2.5" />
      <path d="m8 9 1.6 1.6L12.6 7.6" />
      <path d="M14.5 9.5h2.5" />
      <path d="m8 15.5 1.6 1.6 3-3" />
      <path d="M14.5 16h2.5" />
    </>
  ),
  muhokama: (
    <>
      <path d="M20 13.5a3 3 0 0 1-3 3H9l-4.5 3.5v-3.5H5a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z" />
      <path d="M7.5 8h9M7.5 11.5h5.5" />
    </>
  ),

  // Shaxsiy chat. `muhokama` dan ATAYLAB farq qiladi: u ommaviy
  // muhokamaning bitta katta pufagi, bu esa ikki kishilik yozishma —
  // ikkita ustma-ust pufak. Bir xil ikonka ikki xil bo'limni bildirsa,
  // menyuda qaysi biri qayerga olib borishini ikonkaga qarab ayta
  // olmaysiz.
  xabar: (
    <>
      <path d="M17 11.5a3 3 0 0 1-3 3H8l-4 3v-3a3 3 0 0 1-1-2.2V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3z" />
      <path d="M17 7.5h1.5a3 3 0 0 1 3 3v3.8a3 3 0 0 1-1 2.2v2.5l-3-2.5h-4" />
    </>
  ),

  // ─── Rollar va shaxsiy bo'lim ───
  odam: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  odamlar: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M2.5 19.5a6.5 6.5 0 0 1 13 0" />
      <path d="M16 5.4a3.2 3.2 0 0 1 0 5.2" />
      <path d="M17.5 14.2a6.5 6.5 0 0 1 4 5.3" />
    </>
  ),
  qalqon: (
    <>
      <path d="M12 3 4.5 6v6c0 4.4 3.1 7.9 7.5 9 4.4-1.1 7.5-4.6 7.5-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  yordam: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.6 2.6 0 1 1 4.2 2.1c-1 .7-1.7 1.2-1.7 2.7" />
      <path d="M12 17.5h.01" />
    </>
  ),
  formula: (
    <>
      <path d="M5 4h14M5 20h14" />
      <path d="m7 8 3 4-3 4M17 8l-3 4 3 4" />
      <path d="M11 12h2" />
    </>
  ),
  qadash: (
    <>
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </>
  ),
  kuzatuv: (
    <>
      <path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  kuzatuvYopiq: (
    <>
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a2.5 2.5 0 0 0 3.3 3.3" />
      <path d="M9.9 6.2A10.4 10.4 0 0 1 12 6c6.2 0 9.5 6 9.5 6a14.4 14.4 0 0 1-3.1 3.9" />
      <path d="M6.6 8.1A14 14 0 0 0 2.5 12s3.3 6 9.5 6c1.5 0 2.8-.3 4-.8" />
    </>
  ),
  nizom: (
    <>
      <path d="M12 3v18M5 7h14M7 7l-3 6h6L7 7M17 7l-3 6h6l-3-6M7 21h10" />
    </>
  ),
  ustoz: (
    <>
      <path d="M2.5 8.5 12 4l9.5 4.5L12 13z" />
      <path d="M6.5 10.8V16c0 1.6 2.5 2.8 5.5 2.8s5.5-1.2 5.5-2.8v-5.2" />
      <path d="M21.5 8.5V14" />
    </>
  ),
  hamkor: (
    <>
      <path d="M9 12.5 6.5 15a2.1 2.1 0 0 0 3 3l1-1 1 1a2.1 2.1 0 0 0 3-3" />
      <path d="m3 8 3.5-3.5L11 8l-2 2a1.8 1.8 0 0 1-2.5 0z" />
      <path d="m21 8-3.5-3.5L13 8l2 2a1.8 1.8 0 0 0 2.5 0z" />
    </>
  ),
  chiqish: (
    <>
      <path d="M14.5 4.5h-8a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8" />
      <path d="M11 12h9.5m-3-3.2 3 3.2-3 3.2" />
    </>
  ),

  // ─── Bo'limlar ───
  kanal: (
    <>
      <path d="M4 9.5v5a1.5 1.5 0 0 0 1.5 1.5H8l5.5 3.8V5.7L8 9.5z" />
      <path d="M17 9a4.5 4.5 0 0 1 0 6" />
      <path d="M19.8 6.2a8.5 8.5 0 0 1 0 11.6" />
    </>
  ),
  // ─── Bo'limlar ───
  maktab: (
    <>
      <path d="M3 21h18M3 10h18M5 10v11M9 10v11M15 10v11M19 10v11M12 3l9 7H3l9-7z" />
      <circle cx="12" cy="7" r="1" />
    </>
  ),
  oliy: (
    <>
      <path d="M2.5 8.5 12 4l9.5 4.5L12 13z" />
      <path d="M6.5 10.8V16c0 1.6 2.5 2.8 5.5 2.8s5.5-1.2 5.5-2.8v-5.2" />
      <path d="M21.5 8.5V14" />
    </>
  ),
  tanga: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="5" strokeDasharray="2 2" />
      <path d="M12 9v6M10 10.5h4" />
    </>
  ),
  sovga: (
    <>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13" />
      <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
    </>
  ),
  olmos: (
    <>
      <path d="M6 3h12l4 6-10 12L2 9z" />
      <path d="M2 9h20M10 3l-4 6 6 12 6-12-4-6" />
    </>
  ),
  olov: (
    <path d="M12 2c1.5 3 4 5 4 8a4 4 0 1 1-8 0c0-3 2.5-5 4-8z" />
  ),
  play: (
    <polygon points="6 4 20 12 6 20 6 4" />
  ),
  uchqun: (
    <>
      <path d="m12 3 1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z" />
      <path d="m19 16 .9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9z" />
    </>
  ),
  yurak: (
    <path d="M12 20.5S3.5 15 3.5 8.8A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 8.5 2.8c0 6.2-8.5 11.7-8.5 11.7z" />
  ),
  doska: (
    <>
      <rect x="2.5" y="4" width="19" height="12.5" rx="2" />
      <path d="M9 20h6M12 16.5V20" />
    </>
  ),
  bot: (
    <>
      <rect x="4" y="7.5" width="16" height="12" rx="3" />
      <path d="M12 3.5v4" />
      <circle cx="9" cy="13" r="1.1" />
      <circle cx="15" cy="13" r="1.1" />
      <path d="M1.5 12.5v3M22.5 12.5v3" />
    </>
  ),
  pochta: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="m3.5 7.5 7.4 5.2a2 2 0 0 0 2.2 0l7.4-5.2" />
    </>
  ),
  telegram: <path d="M21 5 3.5 11.6a.5.5 0 0 0 .05.95l4.4 1.25L18.5 7.5l-8.2 7.6.3 4.6a.5.5 0 0 0 .9.25l2.3-2.9 4.3 3.1a.6.6 0 0 0 .93-.35z" />,
    dokon: (
    <>
      <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
      <path d="M2 7h20" />
    </>
  ),
  savat: (
    <>
      <circle cx="8" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
    </>
  ),
  palitra: (
    <>
      <path d="M12 3.5a8.5 8.5 0 0 0 0 17c1 0 1.7-.8 1.7-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.1 0-1 .8-1.7 1.7-1.7h2A4.6 4.6 0 0 0 21 10 8.2 8.2 0 0 0 12 3.5z" />
      <circle cx="7.8" cy="11.5" r="1.1" />
      <circle cx="11" cy="7.8" r="1.1" />
      <circle cx="15.5" cy="9" r="1.1" />
    </>
  ),
  qongiroq: (
    <>
      <path d="M18 9a6 6 0 0 0-12 0c0 5-2 6.5-2 6.5h16S18 14 18 9" />
      <path d="M13.8 19a2 2 0 0 1-3.6 0" />
    </>
  ),
  yulduz: <path d="m12 3.8 2.6 5.3 5.9.85-4.25 4.15 1 5.85L12 17.2l-5.25 2.75 1-5.85L3.5 9.95l5.9-.85z" />,
  grafik: (
    <>
      <path d="M4 20V4" />
      <path d="M4 20h16" />
      <path d="m7.5 15.5 3.5-4.5 3 2.5 4.5-6" />
    </>
  ),
  ustunGrafik: (
    <>
      <path d="M4 20V4" />
      <path d="M4 20h16" />
      <path d="M8.5 16v-4" />
      <path d="M13 16V8" />
      <path d="M17.5 16v-6" />
    </>
  ),
  kubok: (
    <>
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.45 1-1 1H8c-.55 0-1 .45-1 1v1c0 .55.45 1 1 1h8c.55 0 1-.45 1-1v-1c0-.55-.45-1-1-1h-1c-.55 0-1-.45-1-1v-2.34" />
      <path d="M18 4H6v7a6 6 0 0 0 12 0V4z" />
    </>
  ),
  medal: (
    <>
      <circle cx="12" cy="8" r="6" />
      <path d="M15.4 12.8 17 22l-5-3-5 3 1.6-9.2" />
    </>
  ),
  sertifikat: (
    <>
      <rect x="3" y="3" width="18" height="14" rx="2" />
      <path d="M7 7h10M7 11h6" />
      <circle cx="16" cy="18" r="3" />
      <path d="m15 20.5-2 2.5 1-3.5" />
      <path d="m17 20.5 2 2.5-1-3.5" />
    </>
  ),
  ogohlantirish: (
    <>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </>
  ),
  tasdiq: (
    <>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </>
  ),
  soat: (
    <>
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 6 12 12 16 14" />
    </>
  ),
  kengaytirish: (
    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
  ),
  kichraytirish: (
    <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />
  ),
  elon: (
    <>
      <path d="m3 11 18-5v12L3 14v-3z" />
      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
    </>
  ),
  arena: (
    <>
      <path d="M8 5h8c3 0 4.1 2.1 4.8 5l1.3 6.3c.7 3.3-2.1 4.5-4.1 2.6L15 16H9l-3 2.9c-2 1.9-4.8.7-4.1-2.6L3.2 10C3.9 7.1 5 5 8 5Z" fill="currentColor" fillOpacity=".13" />
      <path d="M5.1 9Q5.8 6.8 8 6.8h8q2.2 0 2.9 2.2" strokeWidth=".9" strokeOpacity=".6" />
      <path d="M5.7 11h4M7.7 9v4" strokeWidth="1.9" />
      <g stroke="none" fill="currentColor">
        <circle cx="15" cy="12" r="1.2" />
        <circle cx="17.6" cy="9.6" r="1.2" />
      </g>
    </>
  ),
  oyin: (
    <>
      <rect x="2" y="6" width="20" height="12" rx="4" />
      <path d="M6 12h4M8 10v4" />
      <circle cx="15.5" cy="11" r="1" fill="currentColor" />
      <circle cx="17.5" cy="13" r="1" fill="currentColor" />
    </>
  ),
  maqola: (
    <>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      <path d="M8.5 7h7M8.5 11h7M8.5 15h4.5" />
    </>
  ),
  xarita: (
    <>
      <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" />
      <circle cx="12" cy="11" r="2.3" />
    </>
  ),
  manzil: (
    <>
      <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
      <line x1="9" y1="3" x2="9" y2="18" />
      <line x1="15" y1="6" x2="15" y2="21" />
    </>
  ),
  pauza: (
    <>
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </>
  ),
  ovozsiz: (
    <>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="22" y1="9" x2="16" y2="15" />
      <line x1="16" y1="9" x2="22" y2="15" />
    </>
  ),
  ekranAylantir: (
    <>
      <rect x="4" y="9" width="14" height="10" rx="2" />
      <path d="M18 5.5A7.5 7.5 0 0 0 8.5 3.5" />
      <polyline points="16 2.5 18.5 5.5 15 6.5" />
    </>
  ),
}

/**
 * @param {string} nom      YOLLAR dagi kalit
 * @param {number} olcham   piksel (kenglik = balandlik)
 * @param {number} qalin    chiziq qalinligi
 */
export default function Ikon({ nom, olcham = 20, qalin = 1.6, className = '', ...qolgan }) {
  const yol = YOLLAR[nom]

  // Noma'lum nom kelsa hech narsa chizmaymiz. Ilgari emoji ishlatilganda
  // xato nom ekranda "undefined" bo'lib chiqardi — bu undan yaxshiroq.
  if (!yol) return null

  return (
    <svg
      viewBox="0 0 24 24"
      width={olcham}
      height={olcham}
      fill="none"
      stroke="currentColor"
      strokeWidth={qalin}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...qolgan}
      style={{ flexShrink: 0, ...qolgan.style }}
    >
      {yol}
    </svg>
  )
}

export const IKON_NOMLARI = Object.keys(YOLLAR)
