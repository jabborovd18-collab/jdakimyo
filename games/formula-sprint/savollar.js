// games/formula-sprint/savollar.js
// «Formula Sprint» uchun 160 ta kimyoviy tekshirilgan maktab va abituriyent savollari.
// Har bir formula to‘g‘ri Unicode indekslari bilan yozilgan (H₂SO₄, Al₂(SO₄)₃, CuSO₄·5H₂O).
// Klientga `togriIdx` va `izoh` HECH QACHON yuborilmaydi — tekshiruv faqat serverda!

export const SPRINT_DAVOMIYLIK_MS = 60_000
export const SPRINT_SAVOL_SONI = 30

export const SPRINT_SAVOLLAR = [
  // ── Formula → Nom (48 ta) ──
  { id: 'f01', tur: 'nom', savol: 'H₂SO₄ qanday modda?', variantlar: ['Sulfat kislota', 'Sulfit kislota', 'Sulfid kislota', 'Nitrat kislota'], togriIdx: 0, izoh: 'Oltingugurt +6 darajali kuchli ikki asosli kislota.' },
  { id: 'f02', tur: 'nom', savol: 'HNO₃ formulasining nomi?', variantlar: ['Nitrit kislota', 'Nitrat kislota', 'Ammiak eritmasi', 'Karbonat kislota'], togriIdx: 1, izoh: 'Azot +5 darajali bir asosli kuchli kislota.' },
  { id: 'f03', tur: 'nom', savol: 'NaHCO₃ ning kimyoviy nomi?', variantlar: ['Natriy karbonat', 'Natriy gidrokarbonat', 'Natriy gidroksid', 'Natriy xlorid'], togriIdx: 1, izoh: 'Kundalik hayotda ichimlik sodasi deb ataladi.' },
  { id: 'f04', tur: 'nom', savol: 'Ca(OH)₂ qanday nomlanadi?', variantlar: ['So‘ndirilmagan ohak', 'So‘ndirilgan ohak', 'Ohaktosh', 'Gips'], togriIdx: 1, izoh: 'Kalsiy gidroksid — asos.' },
  { id: 'f05', tur: 'nom', savol: 'CuSO₄·5H₂O qaysi modda?', variantlar: ['Ko‘k tosh (mis kuporosi)', 'Temir kuporosi', 'Rux kuporosi', 'Alebastr'], togriIdx: 0, izoh: 'Mis (II) sulfat pentagidrati.' },
  { id: 'f06', tur: 'nom', savol: 'KMnO₄ ning nomi?', variantlar: ['Kaliy manganat', 'Kaliy permanganat', 'Marganets (IV) oksid', 'Kaliy xromat'], togriIdx: 1, izoh: 'Kuchli oksidlovchi tuz (margansovka).' },
  { id: 'f07', tur: 'nom', savol: 'NH₃ qaysi gaz?', variantlar: ['Azot (II) oksid', 'Ammiak', 'Ammoniy', 'Metan'], togriIdx: 1, izoh: 'O‘tkir hidli, suvda yaxshi eriydigan gaz.' },
  { id: 'f08', tur: 'nom', savol: 'CH₃COOH qaysi kislota?', variantlar: ['Chumoli kislota', 'Sirka kislota', 'Moy kislota', 'Oksalat kislota'], togriIdx: 1, izoh: 'Etan kislota — organik bir asosli kislota.' },
  { id: 'f09', tur: 'nom', savol: 'CaCO₃ ning keng tarqalgan nomi?', variantlar: ['Ohaktosh', 'So‘ndirilgan ohak', 'Gips', 'Bura'], togriIdx: 0, izoh: 'Kalsiy karbonat (bo‘r, marmar, ohaktosh).' },
  { id: 'f10', tur: 'nom', savol: 'Fe₂O₃ qanday nomlanadi?', variantlar: ['Temir (II) oksid', 'Temir (III) oksid', 'Temir kuyundisi', 'Temir sulfid'], togriIdx: 1, izoh: 'Qizil-qo‘ng‘ir rangli amfoter oksid (temir +3 darajada).' },
  { id: 'f11', tur: 'nom', savol: 'H₃PO₄ ning nomi?', variantlar: ['Fosfat kislota', 'Fosfit kislota', 'Metafosfat kislota', 'Borat kislota'], togriIdx: 0, izoh: 'Uch asosli o‘rtacha kuchdagi kislota.' },
  { id: 'f12', tur: 'nom', savol: 'Na₂CO₃·10H₂O qanday ataladi?', variantlar: ['Kristall soda', 'Ichimlik sodasi', 'Glauber tuzi', 'Osh tuzi'], togriIdx: 0, izoh: 'Kir yuvish (kristall) sodasi.' },
  { id: 'f13', tur: 'nom', savol: 'SO₂ qanday oksid?', variantlar: ['Oltingugurt (IV) oksid', 'Oltingugurt (VI) oksid', 'Sulfid angidrid', 'Vodorod sulfid'], togriIdx: 0, izoh: 'Sulfit angidrid — kislotali oksid.' },
  { id: 'f14', tur: 'nom', savol: 'K₂Cr₂O₇ ning nomi?', variantlar: ['Kaliy xromat', 'Kaliy dixromat', 'Xrom (III) oksid', 'Kaliy permanganat'], togriIdx: 1, izoh: 'To‘q sariq rangli kuchli oksidlovchi tuz.' },
  { id: 'f15', tur: 'nom', savol: 'H₂SiO₃ qanday kislota?', variantlar: ['Silikat kislota', 'Borat kislota', 'Xromat kislota', 'Ftorid kislota'], togriIdx: 0, izoh: 'Suvda erimaydigan kuchsiz kislota.' },
  { id: 'f16', tur: 'nom', savol: 'Al₂(SO₄)₃ ning nomi?', variantlar: ['Alyuminiy sulfit', 'Alyuminiy sulfat', 'Alyuminiy sulfid', 'Alyuminiy oksid'], togriIdx: 1, izoh: 'Suv tozalashda ishlatiladigan tuz.' },
  { id: 'f17', tur: 'nom', savol: 'C₆H₁₂O₆ qaysi modda?', variantlar: ['Saxaroza', 'Glyukoza', 'Etanol', 'Glitserin'], togriIdx: 1, izoh: 'Glyukoza (monosaxarid — geksoza).' },
  { id: 'f18', tur: 'nom', savol: 'CO qaysi gaz?', variantlar: ['Karbonat angidrid', 'Is gazi', 'Metan', 'Etan'], togriIdx: 1, izoh: 'Uglerod (II) oksid — tuz hosil qilmaydigan gaz.' },
  { id: 'f19', tur: 'nom', savol: 'AgNO₃ ning texnik nomi?', variantlar: ['Lyapis', 'Kuporos', 'Soda', 'Kalsit'], togriIdx: 0, izoh: 'Kumush nitrat — galogenid ionlarini aniqlaydi.' },
  { id: 'f20', tur: 'nom', savol: 'H₂O₂ qanday modda?', variantlar: ['Vodorod peroksid', 'Og‘ir suv', 'Vodorod oksid', 'Ozon'], togriIdx: 0, izoh: 'Kislorodning oksidlanish darajasi −1.' },
  { id: 'f21', tur: 'nom', savol: 'CaO ning texnik nomi?', variantlar: ['So‘ndirilmagan ohak', 'So‘ndirilgan ohak', 'Ohaktosh', 'Dolomit'], togriIdx: 0, izoh: 'Kalsiy oksid suv bilan shiddatli reaksiyaga kirishadi.' },
  { id: 'f22', tur: 'nom', savol: 'Na₂SO₄·10H₂O qanday ataladi?', variantlar: ['Glauber tuzi', 'Kristall soda', 'Ichimlik sodasi', 'Chili selitrasi'], togriIdx: 0, izoh: 'Mirabilit — natriy sulfat dekogidrati.' },
  { id: 'f23', tur: 'nom', savol: 'FeSO₄·7H₂O qaysi modda?', variantlar: ['Temir kuporosi', 'Mis kuporosi', 'Rux kuporosi', 'Pirit'], togriIdx: 0, izoh: 'Och yashil kristall modda — temir (II) sulfat geptagidrati.' },
  { id: 'f24', tur: 'nom', savol: 'ZnSO₄·7H₂O ning nomi?', variantlar: ['Rux kuporosi', 'Temir kuporosi', 'Mis kuporosi', 'Gips'], togriIdx: 0, izoh: 'Oq rangli rux sulfat geptagidrati.' },
  { id: 'f25', tur: 'nom', savol: 'CaSO₄·2H₂O qaysi mineral?', variantlar: ['Tabiiy gips', 'Alebastr', 'Ohaktosh', 'Anhidrit'], togriIdx: 0, izoh: 'Kalsiy sulfat digidrati.' },
  { id: 'f26', tur: 'nom', savol: 'Fe₃O₄ qanday ataladi?', variantlar: ['Temir kuyundisi', 'Temir (II) oksid', 'Pirit', 'Siderit'], togriIdx: 0, izoh: 'Aralash oksid: FeO·Fe₂O₃ (magnetit).' },
  { id: 'f27', tur: 'nom', savol: 'NaNO₃ ning texnik nomi?', variantlar: ['Chili selitrasi', 'Hind selitrasi', 'Ammiakli selitra', 'Ohakli selitra'], togriIdx: 0, izoh: 'Natriy nitrat — azotli o‘g‘it.' },
  { id: 'f28', tur: 'nom', savol: 'KNO₃ qaysi selitra?', variantlar: ['Hind (kaliyli) selitra', 'Chili selitrasi', 'Ammiakli selitra', 'Norveg selitrasi'], togriIdx: 0, izoh: 'Kaliy nitrat — porox tarkibiga kiradi.' },
  { id: 'f29', tur: 'nom', savol: 'NH₄NO₃ ning nomi?', variantlar: ['Ammiakli selitra', 'Nashatir tuzi', 'Chili selitrasi', 'Mochevina'], togriIdx: 0, izoh: 'Ammoniy nitrat — mashhur azotli o‘g‘it.' },
  { id: 'f30', tur: 'nom', savol: 'NaOH ning texnik nomi?', variantlar: ['O‘yuvchi natriy (kaustik soda)', 'Ichimlik sodasi', 'Kir yuvish sodasi', 'Potash'], togriIdx: 0, izoh: 'Natriy gidroksid — kuchli ishqor.' },
  { id: 'f31', tur: 'nom', savol: 'KOH ning texnik nomi?', variantlar: ['O‘yuvchi kaliy', 'Potash', 'Selitra', 'Gips'], togriIdx: 0, izoh: 'Kaliy gidroksid — suvda yaxshi eriydigan ishqor.' },
  { id: 'f32', tur: 'nom', savol: 'K₂CO₃ qanday nomlanadi?', variantlar: ['Potash', 'O‘yuvchi kaliy', 'Silvinit', 'Karnallit'], togriIdx: 0, izoh: 'Kaliy karbonat — shisha va sovun ishlab chiqarishda ishlatiladi.' },
  { id: 'f33', tur: 'nom', savol: 'HCOOH qaysi kislota?', variantlar: ['Chumoli (metan) kislota', 'Sirka kislota', 'Propan kislota', 'Benzoy kislota'], togriIdx: 0, izoh: 'Aldegid guruhiga ham ega bo‘lgan eng sodda karbon kislota.' },
  { id: 'f34', tur: 'nom', savol: 'C₁₂H₂₂O₁₁ qaysi disaxarid?', variantlar: ['Saxaroza', 'Glyukoza', 'Kraxmal', 'Sellyuloza'], togriIdx: 0, izoh: 'Oddiy shakar — glyukoza va fruktoza qoldiqlaridan tuzilgan.' },
  { id: 'f35', tur: 'nom', savol: 'C₂H₅NO₂ qaysi aminokislota?', variantlar: ['Glitsin', 'Alanin', 'Anilin', 'Mochevina'], togriIdx: 0, izoh: 'Eng sodda aminokislota — aminoetan kislota.' },
  { id: 'f36', tur: 'nom', savol: 'CO(NH₂)₂ qanday modda?', variantlar: ['Mochevina (karbamid)', 'Glitsin', 'Ammoniy karbonat', 'Anilin'], togriIdx: 0, izoh: 'Azotga eng boy qattiq o‘g‘itlardan biri (~46,7% N).' },
  { id: 'f37', tur: 'nom', savol: 'C₆H₅OH qaysi organik modda?', variantlar: ['Fenol', 'Benzol', 'Toluol', 'Anilin'], togriIdx: 0, izoh: 'Karbol kislota — antiseptik xossali bir atomli fenol.' },
  { id: 'f38', tur: 'nom', savol: 'C₆H₅NH₂ ning nomi?', variantlar: ['Anilin', 'Fenol', 'Nitrobenzol', 'Piridin'], togriIdx: 0, izoh: 'Eng sodda aromatik amin.' },
  { id: 'f39', tur: 'nom', savol: 'CH₃OH qaysi modda?', variantlar: ['Metanol (yog‘och spirti)', 'Etanol', 'Formaldegid', 'Aseton'], togriIdx: 0, izoh: 'O‘ta zaharli bir atomli spirt.' },
  { id: 'f40', tur: 'nom', savol: 'HCHO qaysi modda?', variantlar: ['Formaldegid (metanal)', 'Asetaldegid', 'Chumoli kislota', 'Aseton'], togriIdx: 0, izoh: 'Suvdagi 40% li eritmasi formalin deyiladi.' },
  { id: 'f41', tur: 'nom', savol: 'CH₃COCH₃ qaysi modda?', variantlar: ['Aseton (propanon)', 'Sirka kislota', 'Dietil efir', 'Etanol'], togriIdx: 0, izoh: 'Eng sodda keton — keng tarqalgan erituvchi.' },
  { id: 'f42', tur: 'nom', savol: 'FeS₂ qaysi mineral?', variantlar: ['Pirit (temir kolchedani)', 'Temir (II) sulfid', 'Gematit', 'Siderit'], togriIdx: 0, izoh: 'Sulfat kislota ishlab chiqarish xomashyosi.' },
  { id: 'f43', tur: 'nom', savol: 'Na₂S₂O₃ qanday nomlanadi?', variantlar: ['Natriy tiosulfat', 'Natriy sulfat', 'Natriy sulfit', 'Natriy pirosulfat'], togriIdx: 0, izoh: 'Antixlor va fotografiyada fiksaj sifatida qo‘llaniladi.' },
  { id: 'f44', tur: 'nom', savol: 'N₂O qanday ataladi?', variantlar: ['Kulduruvchi gaz', 'Is gazi', 'Tulki dumi', 'Qaldiroq gaz'], togriIdx: 0, izoh: 'Azot (I) oksid — tuz hosil qilmaydigan oksid.' },
  { id: 'f45', tur: 'nom', savol: 'D₂O qanday modda?', variantlar: ['Og‘ir suv', 'Vodorod peroksid', 'Ozon', 'Muz'], togriIdx: 0, izoh: 'Deyteriy oksidi — yadro reaktorlarida sekinlashtiruvchi.' },
  { id: 'f46', tur: 'nom', savol: 'HClO₄ qaysi kislota?', variantlar: ['Perxlorat kislota', 'Xlorat kislota', 'Xlorit kislota', 'Gipoxlorit kislota'], togriIdx: 0, izoh: 'Xlor +7 oksidlanish darajasidagi eng kuchli kislorodli kislota.' },
  { id: 'f47', tur: 'nom', savol: 'SiC ning texnik nomi?', variantlar: ['Karborund', 'Korund', 'Silitsium', 'Kvars'], togriIdx: 0, izoh: 'Kremniy karbid — olmosdan keyin eng qattiq moddalardan.' },
  { id: 'f48', tur: 'nom', savol: 'CaC₂ qaysi modda?', variantlar: ['Kalsiy karbid', 'Kalsiy karbonat', 'Kalsiy sianamid', 'Kalsiy oksid'], togriIdx: 0, izoh: 'Suv bilan atsetilen (C₂H₂) gazini hosil qiladi.' },

  // ── Nom → Formula (44 ta) ──
  { id: 'n01', tur: 'formula', savol: 'Ammoniy xlorid formulasini toping', variantlar: ['NH₄Cl', 'NH₃Cl', 'NaCl', 'NCl₃'], togriIdx: 0, izoh: 'Nashatir tuzi — oq kristall modda.' },
  { id: 'n02', tur: 'formula', savol: 'Kalsiy fosfat formulasini toping', variantlar: ['CaPO₄', 'Ca₃(PO₄)₂', 'Ca₂(PO₄)₃', 'Ca(PO₄)₂'], togriIdx: 1, izoh: 'Ca²⁺ va PO₄³⁻ dan tuziladi: Ca₃(PO₄)₂.' },
  { id: 'n03', tur: 'formula', savol: 'Magniy gidroksid formulasini toping', variantlar: ['MgOH', 'Mg(OH)₂', 'MgO₂H', 'Mg₂OH'], togriIdx: 1, izoh: 'Mg²⁺ ikki valentli: Mg(OH)₂.' },
  { id: 'n04', tur: 'formula', savol: 'Temir (III) gidroksid formulasi?', variantlar: ['Fe(OH)₂', 'Fe(OH)₃', 'FeOH', 'Fe₂(OH)₃'], togriIdx: 1, izoh: 'Qo‘ng‘ir rangli cho‘kma.' },
  { id: 'n05', tur: 'formula', savol: 'Natriy sulfid formulasini toping', variantlar: ['Na₂SO₄', 'Na₂SO₃', 'Na₂S', 'NaS'], togriIdx: 2, izoh: 'Sulfid anionida S²⁻ bor: Na₂S.' },
  { id: 'n06', tur: 'formula', savol: 'Bariy sulfat formulasini toping', variantlar: ['BaSO₃', 'BaSO₄', 'BaS', 'Ba₂SO₄'], togriIdx: 1, izoh: 'Suyultirilgan kislotalarda ham erimaydigan oq cho‘kma.' },
  { id: 'n07', tur: 'formula', savol: 'Kaliy karbonat (potash) formulasi?', variantlar: ['KHCO₃', 'K₂CO₃', 'KCO₃', 'K₂C'], togriIdx: 1, izoh: 'K⁺ va CO₃²⁻ dan tuziladi: K₂CO₃.' },
  { id: 'n08', tur: 'formula', savol: 'Alyuminiy oksid formulasini toping', variantlar: ['AlO', 'AlO₂', 'Al₂O₃', 'Al₃O₂'], togriIdx: 2, izoh: 'Amfoter oksid (korund, yoqut).' },
  { id: 'n09', tur: 'formula', savol: 'Azot (V) oksid formulasini toping', variantlar: ['NO₂', 'N₂O₃', 'N₂O₅', 'NO'], togriIdx: 2, izoh: 'Nitrat kislota angidridi.' },
  { id: 'n10', tur: 'formula', savol: 'Sulfit kislota formulasini toping', variantlar: ['H₂SO₄', 'H₂SO₃', 'H₂S', 'HSO₃'], togriIdx: 1, izoh: 'SO₂ ning suvli eritmasida hosil bo‘ladi.' },
  { id: 'n11', tur: 'formula', savol: 'Xlorid kislota formulasini toping', variantlar: ['HClO', 'HCl', 'HClO₃', 'HClO₄'], togriIdx: 1, izoh: 'Vodorod xloridning suvdagi eritmasi.' },
  { id: 'n12', tur: 'formula', savol: 'Metan formulasini toping', variantlar: ['C₂H₆', 'CH₄', 'C₂H₄', 'C₂H₂'], togriIdx: 1, izoh: 'Eng sodda alkan (tabiiy gaz asosi).' },
  { id: 'n13', tur: 'formula', savol: 'Etanol formulasini toping', variantlar: ['CH₃OH', 'C₂H₅OH', 'CH₃COOH', 'C₃H₈'], togriIdx: 1, izoh: 'Etil spirt (bir atomli spirt).' },
  { id: 'n14', tur: 'formula', savol: 'Etilen (eten) formulasini toping', variantlar: ['C₂H₂', 'C₂H₄', 'C₂H₆', 'CH₄'], togriIdx: 1, izoh: 'Qo‘sh bog‘li eng sodda alken.' },
  { id: 'n15', tur: 'formula', savol: 'Atsetilen (etin) formulasini toping', variantlar: ['C₂H₂', 'C₂H₄', 'C₃H₆', 'C₆H₆'], togriIdx: 0, izoh: 'Uch bog‘li eng sodda alkin.' },
  { id: 'n16', tur: 'formula', savol: 'Benzol formulasini toping', variantlar: ['C₆H₁₂', 'C₆H₆', 'C₆H₁₄', 'C₇H₈'], togriIdx: 1, izoh: 'Aromatik uglevodorodlar asosi.' },
  { id: 'n17', tur: 'formula', savol: 'Rux nitrat formulasini toping', variantlar: ['ZnNO₃', 'Zn(NO₃)₂', 'Zn₂NO₃', 'Zn(NO₂)₂'], togriIdx: 1, izoh: 'Zn²⁺ ikki valentli.' },
  { id: 'n18', tur: 'formula', savol: 'Kremniy (IV) oksid (qum) formulasi?', variantlar: ['SiO', 'SiO₂', 'Si₂O₃', 'H₂SiO₃'], togriIdx: 1, izoh: 'Atom kristall panjarali qattiq modda.' },
  { id: 'n19', tur: 'formula', savol: 'Kalsiy gidrokarbonat formulasini toping', variantlar: ['CaHCO₃', 'Ca(HCO₃)₂', 'Ca₂HCO₃', 'CaCO₃'], togriIdx: 1, izoh: 'Vaqtinchalik qattiq suv tarkibidagi nordon tuz.' },
  { id: 'n20', tur: 'formula', savol: 'Alyuminiy xlorid formulasini toping', variantlar: ['AlCl', 'AlCl₂', 'AlCl₃', 'Al₂Cl₃'], togriIdx: 2, izoh: 'Alyuminiy doimiy III valentli.' },
  { id: 'n21', tur: 'formula', savol: 'Temir (III) sulfat formulasini toping', variantlar: ['FeSO₄', 'Fe₂(SO₄)₃', 'Fe₃(SO₄)₂', 'Fe₂SO₄'], togriIdx: 1, izoh: 'Fe³⁺ va SO₄²⁻ dan tuziladi.' },
  { id: 'n22', tur: 'formula', savol: 'Mis (II) nitrat formulasini toping', variantlar: ['CuNO₃', 'Cu(NO₃)₂', 'Cu₂NO₃', 'Cu(NO₂)₂'], togriIdx: 1, izoh: 'Ko‘k rangli suvda yaxshi eriydigan tuz.' },
  { id: 'n23', tur: 'formula', savol: 'Kaliy ortofosfat formulasini toping', variantlar: ['KPO₄', 'K₂PO₄', 'K₃PO₄', 'KH₂PO₄'], togriIdx: 2, izoh: 'K⁺ va PO₄³⁻ dan tuziladi.' },
  { id: 'n24', tur: 'formula', savol: 'Natriy silikat (suyuq shisha) formulasi?', variantlar: ['NaSiO₃', 'Na₂SiO₃', 'Na₂SiO₄', 'NaSi'], togriIdx: 1, izoh: 'Silikat kislotaning natriyli tuzi.' },
  { id: 'n25', tur: 'formula', savol: 'Magniy nitrid formulasini toping', variantlar: ['MgN', 'Mg₂N₃', 'Mg₃N₂', 'Mg(NO₃)₂'], togriIdx: 2, izoh: 'Mg²⁺ va N³⁻ dan tuziladi.' },
  { id: 'n26', tur: 'formula', savol: 'Xrom (III) oksid formulasini toping', variantlar: ['CrO', 'CrO₃', 'Cr₂O₃', 'Cr₃O₄'], togriIdx: 2, izoh: 'To‘q yashil rangli amfoter oksid.' },
  { id: 'n27', tur: 'formula', savol: 'Fosfor (V) oksid formulasini toping', variantlar: ['P₂O₃', 'P₂O₅', 'PO₂', 'P₄O₆'], togriIdx: 1, izoh: 'Suvni kuchli tortuvchi oq kukun (fosfat angidrid).' },
  { id: 'n28', tur: 'formula', savol: 'Azot (III) oksid formulasini toping', variantlar: ['N₂O₃', 'N₂O₅', 'NO₂', 'N₂O'], togriIdx: 0, izoh: 'Nitrit kislota angidridi.' },
  { id: 'n29', tur: 'formula', savol: 'Oltingugurt (VI) oksid formulasi?', variantlar: ['SO₂', 'SO₃', 'SO', 'S₂O₃'], togriIdx: 1, izoh: 'Sulfat kislota angidridi.' },
  { id: 'n30', tur: 'formula', savol: 'Ftorid kislota formulasini toping', variantlar: ['HF', 'HCl', 'HBr', 'HI'], togriIdx: 0, izoh: 'Shishani erita oladigan yagona galogenovodorod kislota.' },
  { id: 'n31', tur: 'formula', savol: 'Borat kislota formulasini toping', variantlar: ['H₃BO₃', 'H₂BO₃', 'HBO₃', 'H₃BO₄'], togriIdx: 0, izoh: 'Oq tangachasimon kuchsiz kislota.' },
  { id: 'n32', tur: 'formula', savol: 'Karbonat kislota formulasini toping', variantlar: ['H₂CO₃', 'HCO₃', 'H₂CO₂', 'CH₃COOH'], togriIdx: 0, izoh: 'Beqaror kuchsiz ikki asosli kislota.' },
  { id: 'n33', tur: 'formula', savol: 'Glitserin formulasini toping', variantlar: ['C₃H₅(OH)₃', 'C₂H₄(OH)₂', 'C₃H₇OH', 'C₂H₅OH'], togriIdx: 0, izoh: 'Uch atomli spirt (propantriol-1,2,3).' },
  { id: 'n34', tur: 'formula', savol: 'Etilenglikol formulasini toping', variantlar: ['C₂H₄(OH)₂', 'C₃H₅(OH)₃', 'C₂H₅OH', 'CH₃OH'], togriIdx: 0, izoh: 'Ikki atomli spirt — antifriz asosi.' },
  { id: 'n35', tur: 'formula', savol: 'Propan formulasini toping', variantlar: ['C₃H₈', 'C₃H₆', 'C₃H₄', 'C₄H₁₀'], togriIdx: 0, izoh: 'Alkanlar qatori: CₙH₂ₙ₊₂.' },
  { id: 'n36', tur: 'formula', savol: 'Butan formulasini toping', variantlar: ['C₄H₁₀', 'C₄H₈', 'C₃H₈', 'C₅H₁₂'], togriIdx: 0, izoh: 'Ikki tuzilish izomeriga ega alkan.' },
  { id: 'n37', tur: 'formula', savol: 'Toluol (metilbenzol) formulasini toping', variantlar: ['C₇H₈', 'C₆H₆', 'C₈H₁₀', 'C₆H₅OH'], togriIdx: 0, izoh: 'Benzol halqasida bitta −CH₃ guruhi bor.' },
  { id: 'n38', tur: 'formula', savol: 'Stirol (vinilbenzol) formulasini toping', variantlar: ['C₆H₅CH=CH₂', 'C₆H₅CH₃', 'C₆H₅C≡CH', 'C₆H₅NH₂'], togriIdx: 0, izoh: 'Polistirol olish uchun monomer.' },
  { id: 'n39', tur: 'formula', savol: 'Kumush xlorid formulasini toping', variantlar: ['AgCl', 'AgCl₂', 'Ag₂Cl', 'AgClO₃'], togriIdx: 0, izoh: 'Oq tvorogsimon cho‘kma.' },
  { id: 'n40', tur: 'formula', savol: 'Qo‘rg‘oshin (II) sulfid formulasi?', variantlar: ['PbS', 'PbSO₄', 'PbS₂', 'Pb₂S'], togriIdx: 0, izoh: 'Qora rangli suvda erimaydigan cho‘kma.' },
  { id: 'n41', tur: 'formula', savol: 'Ammoniy sulfat formulasini toping', variantlar: ['(NH₄)₂SO₄', 'NH₄SO₄', '(NH₄)₂SO₃', 'NH₄HSO₄'], togriIdx: 0, izoh: 'NH₄⁺ va SO₄²⁻ dan tuzilgan o‘g‘it.' },
  { id: 'n42', tur: 'formula', savol: 'Kalsiy gipoxlorit formulasini toping', variantlar: ['Ca(ClO)₂', 'CaCl₂', 'Ca(ClO₃)₂', 'CaClO'], togriIdx: 0, izoh: 'Oqartiruvchi ohakning faol moddasi.' },
  { id: 'n43', tur: 'formula', savol: 'Natriy alyuminat (suvsiz) formulasi?', variantlar: ['NaAlO₂', 'Na₃AlO₃', 'NaAl₂O₄', 'Na₂AlO₂'], togriIdx: 0, izoh: 'Al₂O₃ ni NaOH bilan eritib qizdirishda olinadi.' },
  { id: 'n44', tur: 'formula', savol: 'Kaliy sulfid formulasini toping', variantlar: ['K₂S', 'KS', 'K₂SO₃', 'K₂SO₄'], togriIdx: 0, izoh: 'K⁺ va S²⁻ dan tuzilgan tuz.' },

  // ── Oksidlanish darajasi / Valentlik (36 ta) ──
  { id: 'o01', tur: 'oks', savol: 'KMnO₄ da marganets (Mn) oksidlanish darajasi?', variantlar: ['+4', '+5', '+6', '+7'], togriIdx: 3, izoh: '+1 + x + 4(−2) = 0 → x = +7.' },
  { id: 'o02', tur: 'oks', savol: 'H₂SO₄ da oltingugurt (S) oksidlanish darajasi?', variantlar: ['+2', '+4', '+6', '−2'], togriIdx: 2, izoh: '2(+1) + x + 4(−2) = 0 → x = +6.' },
  { id: 'o03', tur: 'oks', savol: 'K₂Cr₂O₇ da xrom (Cr) oksidlanish darajasi?', variantlar: ['+3', '+4', '+5', '+6'], togriIdx: 3, izoh: '2(+1) + 2x + 7(−2) = 0 → x = +6.' },
  { id: 'o04', tur: 'oks', savol: 'NH₃ da azot (N) oksidlanish darajasi?', variantlar: ['+3', '−3', '−1', '+5'], togriIdx: 1, izoh: 'x + 3(+1) = 0 → x = −3.' },
  { id: 'o05', tur: 'oks', savol: 'HNO₃ da azot (N) oksidlanish darajasi?', variantlar: ['+3', '+4', '+5', '−3'], togriIdx: 2, izoh: '+1 + x + 3(−2) = 0 → x = +5.' },
  { id: 'o06', tur: 'oks', savol: 'H₂S da oltingugurt (S) oksidlanish darajasi?', variantlar: ['−2', '+2', '+4', '+6'], togriIdx: 0, izoh: '2(+1) + x = 0 → x = −2.' },
  { id: 'o07', tur: 'oks', savol: 'OF₂ da kislorod (O) oksidlanish darajasi?', variantlar: ['−2', '−1', '+1', '+2'], togriIdx: 3, izoh: 'Ftor eng elektromanfiy (−1), shuning uchun O = +2.' },
  { id: 'o08', tur: 'oks', savol: 'NaClO₃ da xlor (Cl) oksidlanish darajasi?', variantlar: ['+1', '+3', '+5', '+7'], togriIdx: 2, izoh: '+1 + x + 3(−2) = 0 → x = +5.' },
  { id: 'o09', tur: 'oks', savol: 'H₂O₂ da kislorod (O) oksidlanish darajasi?', variantlar: ['−2', '−1', '0', '+1'], togriIdx: 1, izoh: 'Peroksidlarda kislorod −1 bo‘ladi.' },
  { id: 'o10', tur: 'oks', savol: 'P₂O₅ da fosforning valentligi nechaga teng?', variantlar: ['III', 'IV', 'V', 'VI'], togriIdx: 2, izoh: 'Fosforning maksimal valentligi V.' },
  { id: 'o11', tur: 'oks', savol: 'CaSO₄ da kalsiyning doimiy valentligi?', variantlar: ['I', 'II', 'III', 'IV'], togriIdx: 1, izoh: '2A guruh metallari doimiy II valentli.' },
  { id: 'o12', tur: 'oks', savol: 'Al(OH)₃ da alyuminiyning valentligi?', variantlar: ['I', 'II', 'III', 'IV'], togriIdx: 2, izoh: 'Alyuminiy doimiy III valentli.' },
  { id: 'o13', tur: 'oks', savol: 'Oddiy modda O₂ da kislorod oksidlanish darajasi?', variantlar: ['−2', '−1', '0', '+2'], togriIdx: 2, izoh: 'Barcha oddiy moddalarda 0 ga teng.' },
  { id: 'o14', tur: 'oks', savol: 'CO₂ da uglerod (C) oksidlanish darajasi?', variantlar: ['+2', '+3', '+4', '−4'], togriIdx: 2, izoh: 'x + 2(−2) = 0 → x = +4.' },
  { id: 'o15', tur: 'oks', savol: 'K₂MnO₄ da marganets (Mn) oksidlanish darajasi?', variantlar: ['+4', '+5', '+6', '+7'], togriIdx: 2, izoh: '2(+1) + x + 4(−2) = 0 → x = +6.' },
  { id: 'o16', tur: 'oks', savol: 'MnO₂ da marganets (Mn) oksidlanish darajasi?', variantlar: ['+2', '+3', '+4', '+6'], togriIdx: 2, izoh: 'x + 2(−2) = 0 → x = +4.' },
  { id: 'o17', tur: 'oks', savol: 'CrO₃ da xrom (Cr) oksidlanish darajasi?', variantlar: ['+3', '+4', '+5', '+6'], togriIdx: 3, izoh: 'x + 3(−2) = 0 → x = +6.' },
  { id: 'o18', tur: 'oks', savol: 'KClO₄ da xlor (Cl) oksidlanish darajasi?', variantlar: ['+3', '+5', '+6', '+7'], togriIdx: 3, izoh: '+1 + x + 4(−2) = 0 → x = +7.' },
  { id: 'o19', tur: 'oks', savol: 'NaClO da xlor (Cl) oksidlanish darajasi?', variantlar: ['−1', '+1', '+3', '+5'], togriIdx: 1, izoh: '+1 + x + (−2) = 0 → x = +1.' },
  { id: 'o20', tur: 'oks', savol: 'HClO₂ da xlor (Cl) oksidlanish darajasi?', variantlar: ['+1', '+3', '+5', '+7'], togriIdx: 1, izoh: '+1 + x + 2(−2) = 0 → x = +3.' },
  { id: 'o21', tur: 'oks', savol: 'NaH da vodorod (H) oksidlanish darajasi?', variantlar: ['+1', '0', '−1', '−2'], togriIdx: 2, izoh: 'Metall gidridlarda vodorod −1 darajada.' },
  { id: 'o22', tur: 'oks', savol: 'CaH₂ da vodorod (H) oksidlanish darajasi?', variantlar: ['−1', '+1', '0', '−2'], togriIdx: 0, izoh: 'Ca = +2, demak H = −1.' },
  { id: 'o23', tur: 'oks', savol: 'CH₄ da uglerod (C) oksidlanish darajasi?', variantlar: ['+4', '0', '−2', '−4'], togriIdx: 3, izoh: 'x + 4(+1) = 0 → x = −4.' },
  { id: 'o24', tur: 'oks', savol: 'HCHO da uglerod (C) oksidlanish darajasi?', variantlar: ['−2', '0', '+2', '+4'], togriIdx: 1, izoh: '2(+1) + x + (−2) = 0 → x = 0.' },
  { id: 'o25', tur: 'oks', savol: 'HCOOH da uglerod (C) oksidlanish darajasi?', variantlar: ['0', '+1', '+2', '+4'], togriIdx: 2, izoh: '2(+1) + x + 2(−2) = 0 → x = +2.' },
  { id: 'o26', tur: 'oks', savol: 'NO₂ da azot (N) oksidlanish darajasi?', variantlar: ['+2', '+3', '+4', '+5'], togriIdx: 2, izoh: 'x + 2(−2) = 0 → x = +4.' },
  { id: 'o27', tur: 'oks', savol: 'N₂O da azot (N) oksidlanish darajasi?', variantlar: ['+1', '+2', '+3', '−1'], togriIdx: 0, izoh: '2x + (−2) = 0 → x = +1.' },
  { id: 'o28', tur: 'oks', savol: 'NaNO₂ da azot (N) oksidlanish darajasi?', variantlar: ['+1', '+3', '+5', '−3'], togriIdx: 1, izoh: '+1 + x + 2(−2) = 0 → x = +3.' },
  { id: 'o29', tur: 'oks', savol: 'H₂SO₃ da oltingugurt (S) oksidlanish darajasi?', variantlar: ['+2', '+4', '+6', '−2'], togriIdx: 1, izoh: '2(+1) + x + 3(−2) = 0 → x = +4.' },
  { id: 'o30', tur: 'oks', savol: 'Na₂S₂O₃ da oltingugurt o‘rtacha darajasi?', variantlar: ['+2', '+4', '+6', '0'], togriIdx: 0, izoh: '2(+1) + 2x + 3(−2) = 0 → x = +2.' },
  { id: 'o31', tur: 'oks', savol: 'FeCl₃ da temirning oksidlanish darajasi?', variantlar: ['+2', '+3', '+4', '+6'], togriIdx: 1, izoh: 'x + 3(−1) = 0 → x = +3.' },
  { id: 'o32', tur: 'oks', savol: 'K₂CrO₄ da xrom (Cr) oksidlanish darajasi?', variantlar: ['+2', '+3', '+6', '+7'], togriIdx: 2, izoh: '2(+1) + x + 4(−2) = 0 → x = +6.' },
  { id: 'o33', tur: 'oks', savol: 'H₃PO₃ da fosforning oksidlanish darajasi?', variantlar: ['+1', '+3', '+5', '−3'], togriIdx: 1, izoh: '3(+1) + x + 3(−2) = 0 → x = +3.' },
  { id: 'o34', tur: 'oks', savol: 'Na₂O₂ da kislorodning oksidlanish darajasi?', variantlar: ['−2', '−1', '0', '+1'], togriIdx: 1, izoh: 'Natriy peroksidda O = −1.' },
  { id: 'o35', tur: 'oks', savol: 'PH₃ da fosforning oksidlanish darajasi?', variantlar: ['+3', '+5', '−3', '−1'], togriIdx: 2, izoh: 'Fosfinda x + 3(+1) = 0 → x = −3.' },
  { id: 'o36', tur: 'oks', savol: 'Ftor (F) ning barcha birikmalardagi valentligi?', variantlar: ['I', 'II', 'III', 'VII'], togriIdx: 0, izoh: 'Ftor doimiy I valentli va −1 oksidlanish darajali.' },

  // ── Modda sinfi, Elektrolitlar & Qonunlar (32 ta) ──
  { id: 's01', tur: 'sinf', savol: 'Al₂O₃ qanday oksidlar sinfiga kiradi?', variantlar: ['Asosli oksid', 'Kislotali oksid', 'Amfoter oksid', 'Tuz hosil qilmaydigan'], togriIdx: 2, izoh: 'Ham kislota, ham ishqor bilan reaksiyaga kirishadi.' },
  { id: 's02', tur: 'sinf', savol: 'Na₂O qanday oksid?', variantlar: ['Asosli oksid', 'Kislotali oksid', 'Amfoter oksid', 'Peroksid'], togriIdx: 0, izoh: 'Suv bilan ishqor (NaOH) hosil qiladi.' },
  { id: 's03', tur: 'sinf', savol: 'SO₃ qanday oksid?', variantlar: ['Asosli oksid', 'Kislotali oksid', 'Amfoter oksid', 'Befarq oksid'], togriIdx: 1, izoh: 'Suv bilan H₂SO₄ hosil qiladi.' },
  { id: 's04', tur: 'sinf', savol: 'NO qanday oksid turiga kiradi?', variantlar: ['Asosli', 'Kislotali', 'Amfoter', 'Tuz hosil qilmaydigan'], togriIdx: 3, izoh: 'CO, NO, N₂O — tuz hosil qilmaydigan oksidlar.' },
  { id: 's05', tur: 'sinf', savol: 'Zn(OH)₂ qanday gidroksid?', variantlar: ['Ishqor', 'Amfoter gidroksid', 'Kuchli kislota', 'O‘rta tuz'], togriIdx: 1, izoh: 'Ham kislota, ham ishqor bilan ta’sirlashadi.' },
  { id: 's06', tur: 'sinf', savol: 'NaHCO₃ qaysi tuzlar sinfiga kiradi?', variantlar: ['O‘rta tuz', 'Nordon tuz', 'Asosli tuz', 'Qo‘sh tuz'], togriIdx: 1, izoh: 'Tarkibida metallga almashinmagan vodorod atomi bor (HCO₃⁻).' },
  { id: 's07', tur: 'sinf', savol: 'Qaysi modda ishqor hisoblanadi?', variantlar: ['Cu(OH)₂', 'KOH', 'Fe(OH)₃', 'Mg(OH)₂'], togriIdx: 1, izoh: 'KOH — suvda yaxshi eriydigan kuchli asos.' },
  { id: 's08', tur: 'sinf', savol: 'Qaysi modda kuchli kislota?', variantlar: ['H₂CO₃', 'H₂SiO₃', 'HCl', 'CH₃COOH'], togriIdx: 2, izoh: 'HCl suvda to‘liq dissotsiatsiyalanadi.' },
  { id: 's09', tur: 'sinf', savol: 'pH = 2 bo‘lgan eritma qanday muhitda?', variantlar: ['Kuchli kislotali', 'Neytral', 'Ishqoriy', 'Kuchsiz ishqoriy'], togriIdx: 0, izoh: 'pH < 7 — kislotali muhit.' },
  { id: 's10', tur: 'sinf', savol: 'Fenolftalein ishqoriy muhitda qaysi rangga kiradi?', variantlar: ['Rangsiz', 'Pushti-malina', 'Sariq', 'Ko‘k'], togriIdx: 1, izoh: 'Kislota va neytral muhitda rangsiz qoladi.' },
  { id: 's11', tur: 'sinf', savol: 'Normal sharoitda 1 mol gazning hajmi?', variantlar: ['11,2 L', '22,4 L', '44,8 L', '6,02 L'], togriIdx: 1, izoh: 'Molyar hajm Vₘ = 22,4 L/mol.' },
  { id: 's12', tur: 'sinf', savol: 'Avogadro soni nechaga teng?', variantlar: ['6,02 × 10²³', '6,02 × 10²²', '3,01 × 10²³', '1,66 × 10⁻²⁷'], togriIdx: 0, izoh: '1 mol moddadagi zarrachalar soni.' },
  { id: 's13', tur: 'sinf', savol: '(CuOH)₂CO₃ qaysi tuzlar sinfiga kiradi?', variantlar: ['Asosli tuz', 'Nordon tuz', 'O‘rta tuz', 'Kompleks tuz'], togriIdx: 0, izoh: 'Tarkibida OH⁻ guruhi bor (malaxit).' },
  { id: 's14', tur: 'sinf', savol: 'ZnO qanday oksidlar sinfiga kiradi?', variantlar: ['Amfoter oksid', 'Asosli oksid', 'Kislotali oksid', 'Peroksid'], togriIdx: 0, izoh: 'Ham kislota, ham ishqor bilan ta’sirlashadi.' },
  { id: 's15', tur: 'sinf', savol: 'BeO qanday oksid?', variantlar: ['Amfoter oksid', 'Asosli oksid', 'Kislotali oksid', 'Befarq oksid'], togriIdx: 0, izoh: 'Berilliy oksid amfoter xossaga ega.' },
  { id: 's16', tur: 'sinf', savol: 'Na₂CO₃ suvli eritmasi qanday muhitga ega?', variantlar: ['Ishqoriy (pH > 7)', 'Kislotali (pH < 7)', 'Neytral (pH = 7)', 'Kuchli kislotali'], togriIdx: 0, izoh: 'Kuchli asos va kuchsiz kislota tuzi anion bo‘yicha gidrolizlanadi.' },
  { id: 's17', tur: 'sinf', savol: 'FeCl₃ suvli eritmasi qanday muhitda?', variantlar: ['Kislotali (pH < 7)', 'Ishqoriy (pH > 7)', 'Neytral (pH = 7)', 'Kuchli ishqoriy'], togriIdx: 0, izoh: 'Kuchsiz asos va kuchli kislota tuzi kation bo‘yicha gidrolizlanadi.' },
  { id: 's18', tur: 'sinf', savol: 'NaCl suvli eritmasi qanday muhitga ega?', variantlar: ['Neytral (pH = 7)', 'Kislotali (pH < 7)', 'Ishqoriy (pH > 7)', 'Kuchli ishqoriy'], togriIdx: 0, izoh: 'Kuchli asos va kuchli kislota tuzi gidrolizlanmaydi.' },
  { id: 's19', tur: 'sinf', savol: 'Qaysi modda kuchsiz elektrolit?', variantlar: ['CH₃COOH', 'NaOH', 'HCl', 'K₂SO₄'], togriIdx: 0, izoh: 'Sirka kislota suvda qisman ionlarga ajraladi.' },
  { id: 's20', tur: 'sinf', savol: 'Qaysi modda noelektrolit?', variantlar: ['Glyukoza (C₆H₁₂O₆)', 'NaCl', 'H₂SO₄', 'KOH'], togriIdx: 0, izoh: 'Eritmada ionlarga ajralmaydi va tok o‘tkazmaydi.' },
  { id: 's21', tur: 'sinf', savol: 'pH = 12 bo‘lgan eritma qanday muhitda?', variantlar: ['Kuchli ishqoriy', 'Neytral', 'Kuchsiz kislotali', 'Kuchli kislotali'], togriIdx: 0, izoh: 'pH > 7 — ishqoriy muhit.' },
  { id: 's22', tur: 'sinf', savol: 'Lakmus kislotali muhitda qaysi rangga kiradi?', variantlar: ['Qizil', 'Ko‘k', 'Sariq', 'Yashil'], togriIdx: 0, izoh: 'Ishqorda ko‘k, neytral muhitda binafsha.' },
  { id: 's23', tur: 'sinf', savol: 'Metiloranj ishqoriy muhitda qaysi rangda?', variantlar: ['Sariq', 'Qizil', 'Ko‘k', 'Malina'], togriIdx: 0, izoh: 'Kislotali muhitda qizil-pushti rangga kiradi.' },
  { id: 's24', tur: 'sinf', savol: 'Suvning molyar massasi nechaga teng?', variantlar: ['18 g/mol', '16 g/mol', '20 g/mol', '32 g/mol'], togriIdx: 0, izoh: '2(1) + 16 = 18 g/mol.' },
  { id: 's25', tur: 'sinf', savol: 'Kislorod (O₂) ning molyar massasi?', variantlar: ['32 g/mol', '16 g/mol', '48 g/mol', '28 g/mol'], togriIdx: 0, izoh: '2 × 16 = 32 g/mol.' },
  { id: 's26', tur: 'sinf', savol: 'Karbonat angidrid (CO₂) molyar massasi?', variantlar: ['44 g/mol', '28 g/mol', '32 g/mol', '56 g/mol'], togriIdx: 0, izoh: '12 + 2(16) = 44 g/mol.' },
  { id: 's27', tur: 'sinf', savol: 'Havoning o‘rtacha molyar massasi?', variantlar: ['29 g/mol', '32 g/mol', '28 g/mol', '22,4 g/mol'], togriIdx: 0, izoh: 'Asosan N₂ (78%) va O₂ (21%) aralashmasi.' },
  { id: 's28', tur: 'sinf', savol: 'Qaysi metall xona haroratida suyuq?', variantlar: ['Simob (Hg)', 'Natriy (Na)', 'Qalay (Sn)', 'Qo‘rg‘oshin (Pb)'], togriIdx: 0, izoh: 'Simob −38,8 °C da eriydi.' },
  { id: 's29', tur: 'sinf', savol: 'Eng elektr o‘tkazuvchan metall qaysi?', variantlar: ['Kumush (Ag)', 'Temir (Fe)', 'Alyuminiy (Al)', 'Rux (Zn)'], togriIdx: 0, izoh: 'Kumush eng yaxshi, undan keyin mis va oltin.' },
  { id: 's30', tur: 'sinf', savol: 'Qaysi element eng yuqori elektromanfiylikka ega?', variantlar: ['Ftor (F)', 'Kislorod (O)', 'Xlor (Cl)', 'Azot (N)'], togriIdx: 0, izoh: 'Pauling shkalasida F ≈ 3,98.' },
  { id: 's31', tur: 'sinf', savol: 'Alkanlarning umumiy formulasi?', variantlar: ['CₙH₂ₙ₊₂', 'CₙH₂ₙ', 'CₙH₂ₙ₋₂', 'CₙH₂ₙ₋₆'], togriIdx: 0, izoh: 'Faqat yakka σ-bog‘li to‘yingan uglevodorodlar.' },
  { id: 's32', tur: 'sinf', savol: 'Alkinlarning umumiy formulasi?', variantlar: ['CₙH₂ₙ₋₂', 'CₙH₂ₙ', 'CₙH₂ₙ₊₂', 'CₙH₂ₙ₋₆'], togriIdx: 0, izoh: 'Tarkibida bitta uch bog‘ bo‘lgan uglevodorodlar.' },
]

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function aralashtir(arr, rnd) {
  const nusxa = [...arr]
  for (let i = nusxa.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1))
    ;[nusxa[i], nusxa[j]] = [nusxa[j], nusxa[i]]
  }
  return nusxa
}

/**
 * Seed asosida deterministik raund savollarini tuzadi (savol + variantlar aralashgan).
 * `korilganIdlar` berilsa avval ko‘rilmagan savollarga ustuvorlik beriladi.
 */
export function sprintRaundSavollarYasa(seed, soni = SPRINT_SAVOL_SONI, korilganIdlar = []) {
  const rnd = mulberry32(Number(seed) || 1)
  let tartiblangan
  if (Array.isArray(korilganIdlar) && korilganIdlar.length > 0) {
    const korilganSet = new Set(korilganIdlar)
    const yangi = SPRINT_SAVOLLAR.filter((q) => !korilganSet.has(q.id))
    const eski = SPRINT_SAVOLLAR.filter((q) => korilganSet.has(q.id))
    tartiblangan = [...aralashtir(yangi, rnd), ...aralashtir(eski, rnd)]
  } else {
    tartiblangan = aralashtir(SPRINT_SAVOLLAR, rnd)
  }
  const tanlangan = tartiblangan.slice(0, Math.min(soni, SPRINT_SAVOLLAR.length))
  return tanlangan.map((q) => {
    const togriMatn = q.variantlar[q.togriIdx]
    const variantlar = aralashtir(q.variantlar, rnd)
    return {
      id: q.id,
      tur: q.tur,
      savol: q.savol,
      variantlar,
      togriIdx: variantlar.indexOf(togriMatn),
      izoh: q.izoh,
    }
  })
}

/**
 * Klientga yuboriladigan xavfsiz shakl — to‘g‘ri javob va izoh olib tashlanadi!
 */
export function sprintKlientSavollari(savollar = []) {
  return savollar.map((q, idx) => ({
    idx,
    id: q.id,
    tur: q.tur,
    savol: q.savol,
    variantlar: q.variantlar,
  }))
}

export function sprintComboMulti(combo) {
  if (combo >= 10) return 5
  if (combo >= 6) return 3
  if (combo >= 3) return 2
  return 1
}

/**
 * Server tomonida ball, combo va LP ni 100% deterministik qayta hisoblash.
 */
export function sprintBallHisobla(javoblar = [], serverSavollar = []) {
  const ishlatilgan = new Set()
  let togriSoni = 0
  let xatoSoni = 0
  let combo = 0
  let maxCombo = 0
  let ball = 0

  for (const j of Array.isArray(javoblar) ? javoblar : []) {
    const idx = Number(j?.idx)
    const tanlov = Number(j?.tanlov)
    if (!Number.isInteger(idx) || idx < 0 || idx >= serverSavollar.length) continue
    if (ishlatilgan.has(idx)) continue
    ishlatilgan.add(idx)

    const savol = serverSavollar[idx]
    if (!Number.isInteger(tanlov) || tanlov < 0 || tanlov >= savol.variantlar.length) continue

    const vaqtMs = Math.max(0, Math.min(60_000, Number(j?.serverVaqtMs ?? j?.vaqtMs) || 5000))
    if (tanlov === savol.togriIdx) {
      togriSoni += 1
      combo += 1
      if (combo > maxCombo) maxCombo = combo
      const multi = sprintComboMulti(combo)
      const tezlikBonus = vaqtMs <= 3000 ? 5 : 0
      ball += 10 * multi + tezlikBonus
    } else {
      xatoSoni += 1
      combo = 0
    }
  }

  const lpMiqdor = togriSoni >= 12 ? 2 : togriSoni >= 5 ? 1 : 0
  return { togriSoni, xatoSoni, maxCombo, ball, lpMiqdor }
}
