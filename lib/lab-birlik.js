// MIQDOR VA O'LCHOV BIRLIGI — laboratoriyaning yagona manbai.
//
// NEGA BU FAYL KERAK BO'LDI. Bugungacha inventar DONA bilan ishlagan:
// `LabItem.soni` — butun son, reaksiya esa `decrement: koef` bilan
// sarflaydi. Ya'ni "2NaOH" degani "2 dona NaOH". 3D laboratoriyadagi
// millilitr esa butunlay o'ylab topilgan edi — `sozlama.js` dagi
// `standartKonsentratsiya: 0.5` konstantasi, izohida ochiq "o'yin sharti"
// deb yozilgan. Foydalanuvchi 5 ml quysa ham, 50 ml quysa ham serverga
// bir xil kalitlar ro'yxati ketardi va stexiometriya bahosi natijaga
// hech qanday ta'sir qilmasdi.
//
// Bu yerda o'sha bo'shliq to'ldiriladi: har bir moddaning o'z birligi bor
// va miqdor haqiqiy son bo'ladi.
//
// ─────────────────────────────────────────────────────────────
// BIRLIK QAYERDAN OLINADI
// ─────────────────────────────────────────────────────────────
//
// Alohida "qaysi modda qanday o'lchanadi" jadvali YOZILMAYDI. Bu ma'lumot
// allaqachon bor: `lib/lab-modda.js` da har bir moddaning agregat holati
// (suyuq / qattiq / gaz) yozilgan. Ikkinchi jadval yaratilsa, u vaqt
// o'tishi bilan birinchisidan uzilib qoladi — masalan modda "qattiq" dan
// "suyuq" ga tuzatilsa, birligi eski holida qolardi.
//
// Shuning uchun qoida bitta va hosilaviy:
//   suyuq → ml   (eritma va suyuqlik idishga quyiladi)
//   gaz   → ml   (gaz ham hajm bilan o'lchanadi)
//   qattiq → gr  (kukun va metall tarozida tortiladi)

import { jadvaldanOl } from "./lab-modda.js";

export const BIRLIKLAR = {
  ml: { nom: "ml", toliq: "millilitr", kasr: 1 },
  gr: { nom: "g", toliq: "gramm", kasr: 2 },
  // Jihoz va sarflanadigan buyum (filtr qog'ozi) donalab sanaladi —
  // ularni ml yoki gramm bilan o'lchash ma'nosiz.
  dona: { nom: "dona", toliq: "dona", kasr: 0 },
};

export const SUKUT_BIRLIK = "dona";

// ─────────────────────────────────────────────────────────────
// ULUSH — bitta "dona" nechaga teng
// ─────────────────────────────────────────────────────────────
//
// Bu son ikki joyda ishlaydi:
//   1. Migratsiya: mavjud inventardagi `soni` shu koeffitsient bilan
//      `miqdor` ga aylanadi. Hech kim boyib yoki kambag'allashib qolmaydi.
//   2. Savdo: do'kondan "1 dona" olingani aslida shuncha ml yoki gr beradi.
//
// 25 ml — bitta probirkani to'ldirgulik (jihoz-modellari.js da probirka
// sig'imi aynan 25). 5 g — tarozida qulay o'lchanadigan eng kichik
// amaliy ulush. Sonlar o'quv nuqtai nazaridan atay yaxlit.
export const ULUSH = {
  ml: 25,
  gr: 5,
  dona: 1,
};

// ─────────────────────────────────────────────────────────────
// O'QISH
// ─────────────────────────────────────────────────────────────

const HOLAT_BIRLIGI = {
  suyuq: "ml",
  gaz: "ml",
  qattiq: "gr",
};

/**
 * Modda kalitidan o'lchov birligini aniqlaydi.
 *
 * Jadvalda yo'q kalit uchun "ml" qaytaradi, `dona` emas: jadvalda
 * yo'qligining eng ehtimolli sababi — bazaga yangi reaksiya qo'shilib,
 * `reagentlar.js` hali qayta yasalmagani. Bunday modda reagent bo'ladi,
 * jihoz emas.
 *
 * @param {string} kalit — "CuSO₄", "Fe", "CO₂↑"
 * @returns {'ml'|'gr'|'dona'}
 */
export function reagentBirligi(kalit) {
  const toza = String(kalit || "")
    .replace("↑", "")
    .replace("↓", "")
    .trim();
  const modda = jadvaldanOl(toza);
  if (!modda) return "ml";
  return HOLAT_BIRLIGI[modda.holat] || "ml";
}

/**
 * Katalog yozuvining birligi. Jihoz va texnika har doim donalab sanaladi,
 * reagent esa o'z agregat holatiga qarab.
 *
 * @param {{kalit: string, turi: string}} def — LabItemDef yoki shunga o'xshash
 */
export function buyumBirligi(def) {
  if (!def) return SUKUT_BIRLIK;
  if (def.turi !== "reagent") return "dona";
  return reagentBirligi(def.kalit);
}

/** Bitta "dona" shu birlikda nechaga teng. */
export function ulush(birlik) {
  return ULUSH[birlik] ?? 1;
}

/**
 * Eski `soni` (dona) dan yangi `miqdor` ga o'tkazish.
 * Migratsiya ham, do'kondagi xarid ham shuni ishlatadi.
 */
export function donadanMiqdor(soni, birlik) {
  return Number(soni || 0) * ulush(birlik);
}

/**
 * 3D laboratoriyada quyilgan hajmni moddaning o'z birligiga o'tkazadi.
 *
 * Nega kerak: sahnada hamma narsa idishga QUYILADI, ya'ni client ml
 * hisoblaydi. Qattiq modda esa grammda o'lchanadi — kukunni qoshiqda
 * solish ham xuddi shu harakat, lekin natijasi massa.
 *
 * O'tkazish ulush nisbati bo'yicha: bir ulush = 25 ml = 5 g, ya'ni
 * to'liq bir ulush quyilsa ikkala birlikda ham to'liq bir ulush chiqadi
 * va stexiometrik nisbat buzilmaydi.
 */
export function hajmniBirlikka(ml, birlik) {
  const son = Number(ml) || 0;
  if (birlik === "ml") return son;
  return (son / ULUSH.ml) * ulush(birlik);
}

/**
 * Teskarisi: moddaning o'z birligidagi miqdorni HAJMGA o'tkazadi.
 *
 * Idishga nima sig'ishini hisoblashda kerak — sig'im millilitrda
 * o'lchanadi, kukun esa grammda. 5 g kukun idishda 25 ml joy egallaydi
 * (bir ulush), ya'ni o'tkazish ulush nisbati bo'yicha.
 */
export function birlikdanHajmga(miqdor, birlik) {
  const son = Number(miqdor) || 0;
  if (birlik === "ml") return son;
  const u = ulush(birlik);
  return u > 0 ? (son / u) * ULUSH.ml : son;
}

/**
 * Reaksiya koeffitsientidan kerakli miqdor.
 *
 * "2NaOH" → 2 × 25 ml = 50 ml. Bu kimyoviy mol emas, o'quv sharti:
 * bazada aniq molyar massalar yo'q, lekin NISBAT to'g'ri qoladi —
 * 1:2 reaksiyada ikkinchisidan haqiqatan ikki barobar ko'p ketadi.
 */
export function koefdanMiqdor(koef, birlik) {
  return Number(koef || 1) * ulush(birlik);
}

/**
 * Ekranga chiqarish uchun: 50 → "50 ml", 12.5 → "12.5 ml", 2.5 → "2.5 g".
 *
 * `kasr` — ENG KO'P nechta kasr xona, majburiy emas. Grammda 0.25 g ma'noli,
 * millilitrda esa 0.25 ml o'lchab bo'lmaydigan aniqlik. Lekin butun son
 * "50.0 ml" bo'lib chiqmasligi kerak — ortiqcha nol o'qishni sekinlashtiradi
 * va aniqlik yo'q joyda aniqlik bordek ko'rsatadi.
 */
export function miqdorniFormatla(miqdor, birlik) {
  const b = BIRLIKLAR[birlik] || BIRLIKLAR[SUKUT_BIRLIK];
  const son = Number(miqdor || 0);
  const yaxlit = son.toFixed(b.kasr).replace(/\.?0+$/, "");
  return `${yaxlit} ${b.nom}`;
}

/**
 * Yetarli miqdor bormi.
 *
 * Kichik bag'rikenglik (epsilon) ataylab: suzuvchi nuqta arifmetikasida
 * 3 × 16.6 = 49.99999999999999 chiqadi va "50 ml kerak, 49.99 bor" degan
 * xato foydalanuvchi uchun tushunarsiz bo'lardi.
 */
export const EPSILON = 0.001;

export function yetadimi(bor, kerak) {
  return Number(bor || 0) + EPSILON >= Number(kerak || 0);
}

// ─────────────────────────────────────────────────────────────
// KIMYO MASALALARI VA TESTLAR UCHUN YAGONA O'LCHOV BIRLIK JADVALI
// (AGENTS.md §1: lib/lab-birlik.js — barcha kimyo birliklarining yagona manbai)
// ─────────────────────────────────────────────────────────────

export const KIMYO_BIRLIK_JADVALI = Object.freeze({
  g: { baza: "g", koef: 1 },
  mg: { baza: "g", koef: 1e-3 },
  kg: { baza: "g", koef: 1e3 },
  l: { baza: "l", koef: 1 },
  ml: { baza: "l", koef: 1e-3 },
  m3: { baza: "l", koef: 1e3 },
  mol: { baza: "mol", koef: 1 },
  mmol: { baza: "mol", koef: 1e-3 },
  kmol: { baza: "mol", koef: 1e3 },
  "mol/l": { baza: "mol/l", koef: 1 },
  "mmol/l": { baza: "mol/l", koef: 1e-3 },
  "g/ml": { baza: "g/ml", koef: 1 },
  "g/l": { baza: "g/ml", koef: 1e-3 },
  "kg/m3": { baza: "g/ml", koef: 1e-3 },
  j: { baza: "j", koef: 1 },
  kj: { baza: "j", koef: 1e3 },
  "kj/mol": { baza: "j/mol", koef: 1e3 },
  "j/mol": { baza: "j/mol", koef: 1 },
  pa: { baza: "pa", koef: 1 },
  kpa: { baza: "pa", koef: 1e3 },
  mpa: { baza: "pa", koef: 1e6 },
  atm: { baza: "pa", koef: 101325 },
  "g/mol": { baza: "g/mol", koef: 1 },
  "%": { baza: "%", koef: 1 },
  ph: { baza: "ph", koef: 1 },
  poh: { baza: "poh", koef: 1 },
  k: { baza: "k", offset: 0, koef: 1 },
  c: { baza: "k", offset: 273.15, koef: 1 },
});

const BIRLIK_PATTERN_LIST = [
  "mol\\/l", "mmol\\/l", "mol\\/dm\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)", "моль\\/л", "ммоль\\/л", "моль\\/дм\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)", "ммоль\\/дм\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)",
  "g\\/mol", "г\\/моль", "g\\/ml", "g\\/cm\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)", "g\\/sm\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)", "г\\/мл", "г\\/см\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)",
  "g\\/l", "g\\/dm\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)", "г\\/л", "г\\/дм\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)", "kg\\/m\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)", "кг\\/м\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)",
  "kj\\/mol", "j\\/mol", "кдж\\/моль", "дж\\/моль",
  "milligramm(?:alar|lar)?", "kilogramm(?:alar|lar)?", "millilitr(?:lar)?", "millimol(?:lar)?", "kilomol(?:lar)?",
  "protsent", "процент(?:ов|а)?", "проц\\.?", "foizli", "foiz", "фоизли", "фоиз",
  "ммоль", "кмоль", "моль", "миллилитр(?:ов|а)?", "литр(?:ов|а)?", "грамм(?:ов|а)?", "килограмм(?:ов|а)?", "миллиграмм(?:ов|а)?",
  "кпа", "мпа", "атм", "кдж", "дж", "мл", "кг", "мг", "м\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)", "дм\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)", "[сc]м\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)",
  "gramm(?:lar)?", "litr(?:lar)?", "gr\\.?",
  "mmol", "kmol", "mol", "kpa", "mpa", "atm", "kj", "ml", "mg", "kg", "dm\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)", "sm\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)", "cm\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)", "m\\s*\\^?\\s*(?:\\{\\s*3\\s*\\}|3|³)",
  "°\\s*c", "°\\s*s", "°\\s*с", "°", "poh", "ph", "pa", "па", "m", "k", "к", "j", "l", "g", "г", "л", "%\\s*-?\\s*li", "%",
];

const BIRLIK_BOSH_RE = new RegExp(
  `^\\s*(?:${BIRLIK_PATTERN_LIST.join("|")})(?=$|[^\\p{L}\\p{N}_])`,
  "iu",
);

const SONAVIY_SANAGICH_RE = /^(?:ta|dona|atom|molekula|ion|elektron|proton|neytron|orbital)(?:\s+(?:atom|molekula|ion))?$/iu;

export function kimyoBirlikAjrat(xom) {
  const toza = String(xom || "")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻₀₁₂₃₄₅₆₇₈₉]/g, (c) => ({
      "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
      "⁺": "+", "⁻": "-",
      "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9",
    }[c] || c))
    .replace(/моль\/л/giu, "mol/l")
    .trim();

  if (!toza) return { birlik: "", qoldiq: "" };

  const mMatch = toza.match(/^\s*[MМ](?=$|[^\p{L}\p{N}_])/u);
  if (mMatch) {
    return {
      birlik: "mol/l",
      qoldiq: toza.slice(mMatch[0].length).trim(),
    };
  }

  const topildi = toza.match(BIRLIK_BOSH_RE);
  if (!topildi) {
    const tek = toza.replace(/[().]/g, "").trim();
    if (SONAVIY_SANAGICH_RE.test(tek)) {
      return { birlik: "", qoldiq: "" };
    }
    return { birlik: "", qoldiq: toza };
  }

  const rawUnit = topildi[0].trim();
  const low = rawUnit.toLowerCase().replace(/[\s{}]/g, "").replace(/\./g, "");
  let birlik = "";

  if (/^(?:mol\/l|mol\/dm\^?3|моль\/л|моль\/дм\^?3)$/.test(low)) birlik = "mol/l";
  else if (/^(?:mmol\/l|ммоль\/л|ммоль\/дм\^?3)$/.test(low)) birlik = "mmol/l";
  else if (/^(?:g\/mol|г\/моль)$/.test(low)) birlik = "g/mol";
  else if (/^(?:g\/ml|g\/cm\^?3|g\/sm\^?3|г\/мл|г\/см\^?3|г\/cм\^?3)$/.test(low)) birlik = "g/ml";
  else if (/^(?:g\/l|g\/dm\^?3|г\/л|г\/дм\^?3)$/.test(low)) birlik = "g/l";
  else if (/^(?:kg\/m\^?3|кг\/м\^?3)$/.test(low)) birlik = "kg/m3";
  else if (/^(?:kj\/mol|кдж\/моль)$/.test(low)) birlik = "kj/mol";
  else if (/^(?:j\/mol|дж\/моль)$/.test(low)) birlik = "j/mol";
  else if (/^(?:mg|milligramm(?:alar|lar)?|мг|миллиграмм(?:ов|а)?)$/.test(low)) birlik = "mg";
  else if (/^(?:kg|kilogramm(?:alar|lar)?|кг|килограмм(?:ов|а)?)$/.test(low)) birlik = "kg";
  else if (/^(?:g|gr|gramm(?:lar)?|г|грамм(?:ов|а)?)$/.test(low)) birlik = "g";
  else if (/^(?:ml|millilitr(?:lar)?|мл|миллилитр(?:ов|а)?|sm\^?3|cm\^?3|см\^?3|cм\^?3)$/.test(low)) birlik = "ml";
  else if (/^(?:m\^?3|м\^?3)$/.test(low)) birlik = "m3";
  else if (/^(?:l|litr(?:lar)?|л|литр(?:ов|а)?|dm\^?3|дм\^?3)$/.test(low)) birlik = "l";
  else if (/^(?:mmol|millimol(?:lar)?|ммоль)$/.test(low)) birlik = "mmol";
  else if (/^(?:kmol|kilomol(?:lar)?|кмоль)$/.test(low)) birlik = "kmol";
  else if (/^(?:mol|моль)$/.test(low)) birlik = "mol";
  else if (/^(?:%-?li|%|foizli|foiz|фоизли|фоиз|protsent|protsentov|проц|процент(?:ов|а)?)$/.test(low)) birlik = "%";
  else if (/^(?:kpa|кпа)$/.test(low)) birlik = "kpa";
  else if (/^(?:mpa|мпа)$/.test(low)) birlik = "mpa";
  else if (/^(?:pa|па)$/.test(low)) birlik = "pa";
  else if (/^(?:atm|атм)$/.test(low)) birlik = "atm";
  else if (/^(?:kj|кдж)$/.test(low)) birlik = "kj";
  else if (/^(?:j|дж)$/.test(low)) birlik = "j";
  else if (/^(?:°c|°s|°с|°)$/.test(low)) birlik = "c";
  else if (/^(?:k|к)$/.test(low)) birlik = "k";
  else if (/^ph$/.test(low)) birlik = "ph";
  else if (/^poh$/.test(low)) birlik = "poh";
  else birlik = low;

  let qoldiq = toza.slice(topildi[0].length).trim();
  const qClean = qoldiq.replace(/[()]/g, " ").trim();
  if (SONAVIY_SANAGICH_RE.test(qClean)) qoldiq = "";

  return { birlik, qoldiq };
}

export function kimyoBirlikNormallashtir(xom) {
  return kimyoBirlikAjrat(xom).birlik;
}

export function kimyoBirlikKonvert(son, manbaBirlik, maqsadBirlik) {
  if (!Number.isFinite(son)) return null;
  if (!manbaBirlik && !maqsadBirlik) return son;
  if (manbaBirlik === maqsadBirlik) return son;

  const src = KIMYO_BIRLIK_JADVALI[manbaBirlik];
  const dst = KIMYO_BIRLIK_JADVALI[maqsadBirlik];
  if (!src || !dst || src.baza !== dst.baza) return null;

  const baseVal = (son + (src.offset || 0)) * (src.koef || 1);
  return baseVal / (dst.koef || 1) - (dst.offset || 0);
}
