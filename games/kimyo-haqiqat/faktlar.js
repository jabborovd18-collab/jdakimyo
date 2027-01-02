// games/kimyo-haqiqat/faktlar.js
// «Kimyo Haqiqat» (To‘g‘ri / Yolg‘on) uchun 160 ta kimyoviy tekshirilgan fakt (80 to‘g‘ri, 80 yolg‘on).
// Barcha formulalar Unicode indekslari bilan aniq yozilgan (H₂SO₄, Fe(OH)₃, BaSO₄, Cu²⁺).
// Klientga `togri` va `izoh` HECH QACHON yuborilmaydi — tekshiruv faqat serverda!

export const HAQIQAT_JON_SONI = 3
export const HAQIQAT_SAVOL_SONI = 30

export const HAQIQAT_FAKTLAR = [
  // ── Anorganik kimyo (44 ta: 22 to‘g‘ri, 22 yolg‘on) ──
  { id: 'a01', tur: 'anorganik', matn: 'H₂SO₄ — ikki asosli kuchli mineral kislota.', togri: true, izoh: 'H₂SO₄ ikki asosli kuchli kislota; suvda bosqichma-bosqich dissotsiatsiyalanadi.' },
  { id: 'a02', tur: 'anorganik', matn: 'Al₂O₃ faqat kislotalar bilan reaksiyaga kirishadigan asosli oksid.', togri: false, izoh: 'Al₂O₃ amfoter oksid: ham kislota, ham ishqor bilan ta’sirlashadi.' },
  { id: 'a03', tur: 'anorganik', matn: 'CO, NO va N₂O tuz hosil qilmaydigan oksidlar qatoriga kiradi.', togri: true, izoh: 'Ular kislota ham, ishqor bilan ham tuz hosil qilmaydi.' },
  { id: 'a04', tur: 'anorganik', matn: 'SiO₂ suvda yaxshi erib silikat kislota hosil qiladi.', togri: false, izoh: 'Kremniy (IV) oksid (qum) suvda umuman erimaydi.' },
  { id: 'a05', tur: 'anorganik', matn: 'NaHCO₃ nordon tuzlar sinfiga kiradi.', togri: true, izoh: 'Gidrokarbonat anioni (HCO₃⁻) tarkibida metallga almashinmagan vodorod bor.' },
  { id: 'a06', tur: 'anorganik', matn: 'Osh tuzi (NaCl) eritmasi elektr tokini o‘tkazmaydi.', togri: false, izoh: 'NaCl kuchli elektrolit — suvda Na⁺ va Cl⁻ ionlariga ajraladi.' },
  { id: 'a07', tur: 'anorganik', matn: 'Ftor (F) barcha birikmalarda faqat −1 oksidlanish darajasini namoyon etadi.', togri: true, izoh: 'Ftor eng elektromanfiy element (χ ≈ 3,98).' },
  { id: 'a08', tur: 'anorganik', matn: 'KMnO₄ da marganetsning oksidlanish darajasi +5 ga teng.', togri: false, izoh: '+1 + x + 4(−2) = 0 → Mn = +7.' },
  { id: 'a09', tur: 'anorganik', matn: 'OF₂ molekulasida kislorod +2 oksidlanish darajasiga ega.', togri: true, izoh: 'Ftor kisloroddan elektromanfiyroq (−1), shuning uchun O = +2.' },
  { id: 'a10', tur: 'anorganik', matn: 'Simob (Hg) oddiy sharoitda qattiq metall.', togri: false, izoh: 'Simob odatiy sharoitda (20–25 °C) suyuq holatda bo‘ladigan yagona metall.' },
  { id: 'a11', tur: 'anorganik', matn: 'NH₃ (ammiak) suvli eritmasi kuchsiz asos xossasiga ega.', togri: true, izoh: 'NH₃ + H₂O ⇌ NH₄⁺ + OH⁻.' },
  { id: 'a12', tur: 'anorganik', matn: 'Ozon (O₃) va kislorod (O₂) bir-birining izotoplari hisoblanadi.', togri: false, izoh: 'Ular kislorodning allotropik shakl o‘zgarishlari.' },
  { id: 'a13', tur: 'anorganik', matn: 'BaSO₄ suyultirilgan kislotalarda ham erimaydigan oq cho‘kma.', togri: true, izoh: 'SO₄²⁻ ionining klassik sifat reaksiyasi.' },
  { id: 'a14', tur: 'anorganik', matn: 'Cu(OH)₂ qizdirilganda mis va kislorodga parchalanadi.', togri: false, izoh: 'Cu(OH)₂ → CuO + H₂O (qora rangli mis (II) oksid).' },
  { id: 'a15', tur: 'anorganik', matn: 'HNO₃ konsentrlangan eritmasi sovuqda temir va alyuminiyni passivlaydi.', togri: true, izoh: 'Metall yuzasida himoya oksid pardasi hosil bo‘ladi.' },
  { id: 'a16', tur: 'anorganik', matn: 'H₂O₂ da kislorodning oksidlanish darajasi −2 ga teng.', togri: false, izoh: 'Peroksidlarda kislorod −1 oksidlanish darajasida bo‘ladi.' },
  { id: 'a17', tur: 'anorganik', matn: 'Ca(OH)₂ ning suvdagi eritmasi ohakli suv deyiladi.', togri: true, izoh: 'CO₂ ni aniqlashda loyqalanadi (CaCO₃ hosil bo‘ladi).' },
  { id: 'a18', tur: 'anorganik', matn: 'Xlor (Cl₂) havodan yengil gaz.', togri: false, izoh: 'M(Cl₂) = 71 g/mol, havodan ~2,45 marta og‘ir.' },
  { id: 'a19', tur: 'anorganik', matn: 'K₂Cr₂O₇ kislotali muhitda kuchli oksidlovchi sifatida Cr³⁺ ga o‘tadi.', togri: true, izoh: 'Eritma to‘q sariqdan yashil rangga o‘zgaradi.' },
  { id: 'a20', tur: 'anorganik', matn: 'HF (ftorid kislota) shisha bilan reaksiyaga kirishmaydi.', togri: false, izoh: 'HF shishadagi SiO₂ ni eritadi: SiO₂ + 4HF → SiF₄ + 2H₂O.' },
  { id: 'a21', tur: 'anorganik', matn: 'Fe(OH)₃ suvda erimaydigan qo‘ng‘ir rangli cho‘kma.', togri: true, izoh: 'Fe³⁺ ionini aniqlashda muhim belgi.' },
  { id: 'a22', tur: 'anorganik', matn: 'Natriy va kaliy metallari suv bilan oddiy haroratda ta’sirlashmaydi.', togri: false, izoh: 'Ishqoriy metallar suv bilan shiddatli reaksiyaga kirishib H₂ chiqaradi.' },
  { id: 'a23', tur: 'anorganik', matn: 'ZnO va Zn(OH)₂ amfoter birikmalar qatoriga kiradi.', togri: true, izoh: 'Ular ham kislota, ham ishqor bilan ta’sirlashadi.' },
  { id: 'a24', tur: 'anorganik', matn: 'SO₃ suv bilan reaksiyaga kirishib H₂SO₃ hosil qiladi.', togri: false, izoh: 'SO₃ + H₂O → H₂SO₄ (sulfat kislota).' },
  { id: 'a25', tur: 'anorganik', matn: 'CaO suv bilan qo‘shilganda so‘ndirilgan ohak Ca(OH)₂ hosil bo‘ladi.', togri: true, izoh: 'CaO + H₂O → Ca(OH)₂ + Q (ekzotermik reaksiya).' },
  { id: 'a26', tur: 'anorganik', matn: 'Azot (N₂) molekulasida atomlar yakka bog‘ bilan bog‘langan.', togri: false, izoh: 'N₂ molekulasida mustahkam uch bog‘ (N≡N) mavjud.' },
  { id: 'a27', tur: 'anorganik', matn: 'Kislotali yomg‘irlarning asosiy sababchilari SO₂ va NO₂ gazlaridir.', togri: true, izoh: 'Ular suv bilan sulfit, sulfat va nitrat kislotalar hosil qiladi.' },
  { id: 'a28', tur: 'anorganik', matn: 'Oq fosfor suvda yaxshi eriydigan xavfsiz modda.', togri: false, izoh: 'Oq fosfor o‘ta zaharli va havoda o‘z-o‘zidan yonadi; suv ostida saqlanadi.' },
  { id: 'a29', tur: 'anorganik', matn: 'Olmos va grafit uglerodning allotropik shakl o‘zgarishlaridir.', togri: true, izoh: 'Ikkalasi ham faqat C atomlaridan tuzilgan, panjarasi turlicha.' },
  { id: 'a30', tur: 'anorganik', matn: 'HClO₄ xlorid kislotadan (HCl) kuchsizroq kislota.', togri: false, izoh: 'Perxlorat kislota (HClO₄) eng kuchli noorganik kislotalardan biridir.' },
  { id: 'a31', tur: 'anorganik', matn: 'Kalsiy va magniy ionlari suvning qattiqligini keltirib chiqaradi.', togri: true, izoh: 'Ca²⁺ va Mg²⁺ gidrokarbonatlari vaqtinchalik qattiqlik beradi.' },
  { id: 'a32', tur: 'anorganik', matn: 'Suvning vaqtinchalik qattiqligini qaynatish orqali yo‘qotib bo‘lmaydi.', togri: false, izoh: 'Qaynatganda Ca(HCO₃)₂ → CaCO₃↓ + CO₂↑ + H₂O.' },
  { id: 'a33', tur: 'anorganik', matn: 'Pirit (FeS₂) sulfat kislota olishda asosiy xomashyo hisoblanadi.', togri: true, izoh: 'Piritni kuydirganda SO₂ gazi ajralib chiqadi.' },
  { id: 'a34', tur: 'anorganik', matn: 'Mis (Cu) konsentrlangan nitrat kislota bilan vodorod (H₂) ajratadi.', togri: false, izoh: 'Mis + kons. HNO₃ → Cu(NO₃)₂ + 2NO₂↑ + 2H₂O.' },
  { id: 'a35', tur: 'anorganik', matn: 'CO₂ qattiq holatda «quruq muz» deb ataladi.', togri: true, izoh: 'Sublimatsiyalanib (−78,5 °C) suyuqlanmasdan gazga o‘tadi.' },
  { id: 'a36', tur: 'anorganik', matn: 'Alyuminiy erkin holda tabiatda sof metall shaklida ko‘p uchraydi.', togri: false, izoh: 'Alyuminiy faol metall — faqat boksit, korund kabi birikmalarda bo‘ladi.' },
  { id: 'a37', tur: 'anorganik', matn: 'Brom (Br₂) xona haroratida to‘q qo‘ng‘ir rangli suyuqlik.', togri: true, izoh: 'Suyuq holatdagi yagona nemetall.' },
  { id: 'a38', tur: 'anorganik', matn: 'Yod (I₂) xona haroratida och sariq gaz.', togri: false, izoh: 'Yod oddiy sharoitda to‘q binafsha-kulrang qattiq kristall.' },
  { id: 'a39', tur: 'anorganik', matn: 'H₂CO₃ va H₂SO₃ beqaror kuchsiz kislotalar hisoblanadi.', togri: true, izoh: 'Osonlik bilan CO₂ + H₂O va SO₂ + H₂O ga parchalanadi.' },
  { id: 'a40', tur: 'anorganik', matn: 'K₂SO₄ suvli eritmasi kuchli ishqoriy muhitga ega.', togri: false, izoh: 'Kuchli asos va kuchli kislota tuzi — pH = 7 (neytral).' },
  { id: 'a41', tur: 'anorganik', matn: 'Na₂CO₃ suvda gidrolizlanib ishqoriy muhit hosil qiladi.', togri: true, izoh: 'CO₃²⁻ + H₂O ⇌ HCO₃⁻ + OH⁻.' },
  { id: 'a42', tur: 'anorganik', matn: 'Natriy va kaliy metallari havoda oksidlanmaydi.', togri: false, izoh: 'Ular havoda tez oksidlanadi, shuning uchun kerosin ostida saqlanadi.' },
  { id: 'a43', tur: 'anorganik', matn: 'Ammiak (NH₃) havodan yengil gaz.', togri: true, izoh: 'M(NH₃) = 17 g/mol, M(havo) ≈ 29 g/mol.' },
  { id: 'a44', tur: 'anorganik', matn: 'CO (is gazi) hidda o‘tkir va yorqin yashil rangga ega.', togri: false, izoh: 'CO rangsiz va hidsiz o‘ta zaharli gaz.' },

  // ── Organik kimyo (44 ta: 22 to‘g‘ri, 22 yolg‘on) ──
  { id: 'g01', tur: 'organik', matn: 'Alkanlarning umumiy formulasi CₙH₂ₙ₊₂.', togri: true, izoh: 'To‘yingan uglevodorodlarda faqat yakka σ-bog‘lar bo‘ladi.' },
  { id: 'g02', tur: 'organik', matn: 'Benzol (C₆H₆) bromli suvni oddiy sharoitda darhol rangsizlantiradi.', togri: false, izoh: 'Benzol aromatik halqa barqarorligi tufayli bromli suvni rangsizlantirmaydi.' },
  { id: 'g03', tur: 'organik', matn: 'Etanol (C₂H₅OH) natriy metalli bilan H₂ gazini ajratadi.', togri: true, izoh: '2C₂H₅OH + 2Na → 2C₂H₅ONa + H₂↑.' },
  { id: 'g04', tur: 'organik', matn: 'Metan (CH₄) molekulasi tekis kvadrat tuzilishga ega.', togri: false, izoh: 'Metanda uglerod sp³ gibridlangan — tetraedr (109,5°).' },
  { id: 'g05', tur: 'organik', matn: 'Sirka kislota (CH₃COOH) kuchsiz organik bir asosli kislota.', togri: true, izoh: 'Suvda qisman dissotsiatsiyalanadi.' },
  { id: 'g06', tur: 'organik', matn: 'Glyukoza va fruktoza bir-birining gomologlari hisoblanadi.', togri: false, izoh: 'Ikkalasining formulasi C₆H₁₂O₆ — ular izomerlar.' },
  { id: 'g07', tur: 'organik', matn: 'Etilen (C₂H₄) da uglerod atomlari sp² gibridlanish holatida.', togri: true, izoh: 'Qo‘sh bog‘li alkenlar tekis tuzilishli (120°).' },
  { id: 'g08', tur: 'organik', matn: 'Atsetilen (C₂H₂) molekulasida faqat bitta π-bog‘ mavjud.', togri: false, izoh: 'Uch bog‘da 1 ta σ va 2 ta π-bog‘ bor.' },
  { id: 'g09', tur: 'organik', matn: 'Kraxmal yod eritmasi ta’sirida to‘q ko‘k rangga kiradi.', togri: true, izoh: 'Kraxmalni aniqlashning mashhur sifat reaksiyasi.' },
  { id: 'g10', tur: 'organik', matn: 'Aminokislotalar tarkibida faqat karboksil guruhi bo‘ladi.', togri: false, izoh: 'Ham amino (−NH₂), ham karboksil (−COOH) guruhlari mavjud.' },
  { id: 'g11', tur: 'organik', matn: 'Glitserin uch atomli spirt bo‘lib, Cu(OH)₂ bilan ko‘k eritma beradi.', togri: true, izoh: 'Ko‘p atomli spirtlarga xos sifat reaksiya.' },
  { id: 'g12', tur: 'organik', matn: 'Propan (C₃H₈) ning tuzilish izomerlari 3 ta bo‘ladi.', togri: false, izoh: 'Metan, etan va propanda tuzilish izomerlari yo‘q.' },
  { id: 'g13', tur: 'organik', matn: 'Aldegidlar «kumush ko‘zgu» reaksiyasiga kirishadi.', togri: true, izoh: 'Ag₂O ning ammiakli eritmasi bilan Ag cho‘kmasi tushadi.' },
  { id: 'g14', tur: 'organik', matn: 'Sellyuloza inson oshqozonida to‘liq hazm bo‘lib glyukozaga aylanadi.', togri: false, izoh: 'Inson organizmida sellyulozani parchalovchi sellyulaza fermenti yo‘q.' },
  { id: 'g15', tur: 'organik', matn: 'Polietilen etilenni polimerlash natijasida olinadi.', togri: true, izoh: 'nCH₂=CH₂ → (−CH₂−CH₂−)ₙ.' },
  { id: 'g16', tur: 'organik', matn: 'Yog‘lar glitserin va mineral kislotalarning murakkab efirlari.', togri: false, izoh: 'Yog‘lar glitserin va yuqori karbon kislotalarning efirlari.' },
  { id: 'g17', tur: 'organik', matn: 'Toluol (C₇H₈) kaliy permanganat bilan oksidlanganda benzoy kislota beradi.', togri: true, izoh: 'Metil guruhi −COOH guruhiga aylanadi.' },
  { id: 'g18', tur: 'organik', matn: 'Alkinlarning umumiy formulasi CₙH₂ₙ.', togri: false, izoh: 'Alkinlar: CₙH₂ₙ₋₂. CₙH₂ₙ — alken va sikloalkanlar.' },
  { id: 'g19', tur: 'organik', matn: 'Fenol (C₆H₅OH) FeCl₃ eritmasi bilan binafsha rang hosil qiladi.', togri: true, izoh: 'Fenolning sifat reaksiyasi.' },
  { id: 'g20', tur: 'organik', matn: 'Saxaroza «kumush ko‘zgu» reaksiyasiga kirishadi.', togri: false, izoh: 'Saxaroza qaytarilmaydigan disaxarid.' },
  { id: 'g21', tur: 'organik', matn: 'Oqsillarning monomerlari α-aminokislotalar hisoblanadi.', togri: true, izoh: 'Ular peptid bog‘i (−CO−NH−) bilan bog‘lanadi.' },
  { id: 'g22', tur: 'organik', matn: 'Metanol (CH₃OH) inson salomatligi uchun mutlaqo xavfsiz spirt.', togri: false, izoh: 'Metanol o‘ta zaharli — ko‘r bo‘lish va o‘limga olib kelishi mumkin.' },
  { id: 'g23', tur: 'organik', matn: 'Butan (C₄H₁₀) ikki xil tuzilish izomeriga ega: n-butan va izobutan.', togri: true, izoh: 'Izomerlanish alkanlarda butandan boshlanadi.' },
  { id: 'g24', tur: 'organik', matn: 'Etan (C₂H₆) bromli suvni oddiy sharoitda rangsizlantiradi.', togri: false, izoh: 'Alkanlar to‘yingan — birikish reaksiyasiga kirishmaydi.' },
  { id: 'g25', tur: 'organik', matn: 'Alkenlar bromli suvni va KMnO₄ eritmasini rangsizlantiradi.', togri: true, izoh: 'Qo‘sh bog‘ hisobiga sifat reaksiyalar.' },
  { id: 'g26', tur: 'organik', matn: 'Atsetilen (C₂H₂) molekulasida uglerod sp² gibridlangan.', togri: false, izoh: 'Uch bog‘li uglerodlar sp gibridlangan (chiziqli, 180°).' },
  { id: 'g27', tur: 'organik', matn: 'Chumoli kislota (HCOOH) ham kislota, ham aldegid xossasini namoyon etadi.', togri: true, izoh: 'Unda −CHO fragmenti bor, shuning uchun «kumush ko‘zgu» beradi.' },
  { id: 'g28', tur: 'organik', matn: 'Kauchukning vulkanizatsiyasi tarkibiga natriy qo‘shish orqali bajariladi.', togri: false, izoh: 'Vulkanizatsiya oltingugurt (S) bilan qizdirish orqali rezina olishdir.' },
  { id: 'g29', tur: 'organik', matn: 'Sovunlar yuqori karbon kislotalarning natriyli yoki kaliyli tuzlaridir.', togri: true, izoh: 'Natriyli sovun qattiq, kaliyli sovun suyuq bo‘ladi.' },
  { id: 'g30', tur: 'organik', matn: 'Spirt va karbon kislota orasidagi murakkab efir olish reaksiyasi gidroliz deyiladi.', togri: false, izoh: 'Bu jarayon eterifikatsiya; gidroliz esa uning teskarisi.' },
  { id: 'g31', tur: 'organik', matn: 'Kraxmal va sellyuloza polisaxaridlarga kiradi.', togri: true, izoh: 'Ikkalasining tarkibiy birligi (C₆H₁₀O₅)ₙ.' },
  { id: 'g32', tur: 'organik', matn: 'Anilin (C₆H₅NH₂) ammiakdan kuchliroq asos hisoblanadi.', togri: false, izoh: 'Benzol halqasi azotning juft elektronini tortib asoslikni kamaytiradi.' },
  { id: 'g33', tur: 'organik', matn: 'Glyukozaning spirtli bijg‘ishi natijasida etanol va CO₂ hosil bo‘ladi.', togri: true, izoh: 'C₆H₁₂O₆ → 2C₂H₅OH + 2CO₂↑.' },
  { id: 'g34', tur: 'organik', matn: 'Siklik alkanlarning umumiy formulasi CₙH₂ₙ₊₂.', togri: false, izoh: 'Sikloalkanlar umumiy formulasi CₙH₂ₙ.' },
  { id: 'g35', tur: 'organik', matn: 'Tabiiy gazning asosiy tarkibiy qismi metan (CH₄) dir.', togri: true, izoh: 'Odatda 80–98% metandan iborat.' },
  { id: 'g36', tur: 'organik', matn: 'Formaldegid (HCHO) qattiq metall ko‘rinishidagi modda.', togri: false, izoh: 'Formaldegid o‘tkir hidli rangsiz gaz.' },
  { id: 'g37', tur: 'organik', matn: 'Oqsillar yuqori haroratda yoki kislota ta’sirida denaturatsiyaga uchraydi.', togri: true, izoh: 'Uchinchi va to‘rtinchi tuzilishi buziladi.' },
  { id: 'g38', tur: 'organik', matn: 'Aseton (CH₃COCH₃) aldegidlar sinfiga mansub.', togri: false, izoh: 'Aseton — eng sodda keton (propanon).' },
  { id: 'g39', tur: 'organik', matn: 'Etilen va propilen bir-birining gomologlari hisoblanadi.', togri: true, izoh: 'Farqi bitta −CH₂− guruhi (gomologik farq).' },
  { id: 'g40', tur: 'organik', matn: 'Benzol (C₆H₆) molekulasida 6 ta alohida qo‘sh bog‘ mavjud.', togri: false, izoh: 'Benzolda umumlashgan π-elektron tizimi (aromatik halqa) bor.' },
  { id: 'g41', tur: 'organik', matn: 'Gidrogenlash reaksiyasi suyuq yog‘larni qattiq margaringa aylantiradi.', togri: true, izoh: 'Qo‘sh bog‘larga H₂ birikadi (Ni katalizatori).' },
  { id: 'g42', tur: 'organik', matn: 'Kuchli kislotalar aminokislotalar bilan reaksiyaga kirishmaydi.', togri: false, izoh: 'Aminokislotalar amfoter — ham kislota, ham asos bilan ta’sirlashadi.' },
  { id: 'g43', tur: 'organik', matn: 'Kalsiy karbidga suv ta’sir ettirib atsetilen (C₂H₂) olinadi.', togri: true, izoh: 'CaC₂ + 2H₂O → Ca(OH)₂ + C₂H₂↑.' },
  { id: 'g44', tur: 'organik', matn: 'Sirka kislota (CH₃COOH) suvda umuman erimaydi.', togri: false, izoh: 'Sirka kislota suv bilan istalgan nisbatda aralashadi.' },

  // ── Umumiy kimyo va Atom (36 ta: 18 to‘g‘ri, 18 yolg‘on) ──
  { id: 'u01', tur: 'umumiy', matn: 'Normal sharoitda (0 °C, 1 atm) 1 mol har qanday gaz 22,4 L hajm egallaydi.', togri: true, izoh: 'Avogadro qonunidan kelib chiqadi: Vₘ = 22,4 L/mol.' },
  { id: 'u02', tur: 'umumiy', matn: 'Atom yadrosida protonlar va elektronlar joylashadi.', togri: false, izoh: 'Yadroda protonlar va neytronlar bo‘ladi; elektronlar qobiqda.' },
  { id: 'u03', tur: 'umumiy', matn: 'Katalizator reaksiya tezligini oshiradi, lekin muvozanatni siljitmaydi.', togri: true, izoh: 'Aktivlanish energiyasini kamaytirib to‘g‘ri va teskari tezlikni teng oshiradi.' },
  { id: 'u04', tur: 'umumiy', matn: 'pH = 3 bo‘lgan eritma ishqoriy muhitga ega.', togri: false, izoh: 'pH < 7 — kislotali, pH = 7 — neytral, pH > 7 — ishqoriy.' },
  { id: 'u05', tur: 'umumiy', matn: 'Izotoplar bir xil proton soniga, lekin har xil neytron soniga ega.', togri: true, izoh: 'Masalan, ¹²C va ¹⁴C (ikkalasida 6 ta proton bor).' },
  { id: 'u06', tur: 'umumiy', matn: 'Davriy jadvalda chapdan o‘ngga atom radiusi ortib boradi.', togri: false, izoh: 'Yadro zaryadi ortishi bilan elektronlar tortiladi — radius kamayadi.' },
  { id: 'u07', tur: 'umumiy', matn: 'Avogadro soni Nₐ ≈ 6,02 × 10²³ mol⁻¹ ga teng.', togri: true, izoh: '1 mol moddadagi tarkibiy zarrachalar soni.' },
  { id: 'u08', tur: 'umumiy', matn: 'Ekzotermik reaksiyalarda issiqlik atrof-muhitdan yutiladi.', togri: false, izoh: 'Ekzotermikda issiqlik ajraladi (+Q, ΔH < 0).' },
  { id: 'u09', tur: 'umumiy', matn: 'Oksidlanish jarayonida atom elektron yo‘qotadi.', togri: true, izoh: 'Oksidlanish darajasi ortadi.' },
  { id: 'u10', tur: 'umumiy', matn: 'Inert (asl) gazlar tashqi elektron qobig‘ida 4 ta elektronga ega.', togri: false, izoh: 'Geliy (He) da 2 ta, qolganlarida 8 ta elektron bor.' },
  { id: 'u11', tur: 'umumiy', matn: 'Kovalent qutbsiz bog‘ bir xil elektromanfiylikdagi atomlar orasida hosil bo‘ladi.', togri: true, izoh: 'Masalan: H₂, O₂, N₂, Cl₂.' },
  { id: 'u12', tur: 'umumiy', matn: 'Bosimni oshirish gaz ishtirokidagi muvozanatni doim o‘ngga siljitadi.', togri: false, izoh: 'Muvozanat gaz mollar soni kamayadigan tomonga siljiydi.' },
  { id: 'u13', tur: 'umumiy', matn: 'Molyar massa M ning birligi g/mol.', togri: true, izoh: '1 mol moddaning grammdagi massasi.' },
  { id: 'u14', tur: 'umumiy', matn: 'Neytron musbat zaryadga ega zarracha.', togri: false, izoh: 'Neytron elektr jihatdan neytral (zaryadi 0).' },
  { id: 'u15', tur: 'umumiy', matn: 'Suvning qaynash harorati vodorod bog‘lari tufayli yuqori (100 °C).', togri: true, izoh: 'H₂S (−60 °C) bilan solishtirganda yaqqol farq.' },
  { id: 'u16', tur: 'umumiy', matn: 'Qattiq modda to‘g‘ridan-to‘g‘ri gazga o‘tishi kondensatsiya deyiladi.', togri: false, izoh: 'Bu jarayon sublimatsiya (masalan, yod va quruq muz).' },
  { id: 'u17', tur: 'umumiy', matn: 'Kimyoviy reaksiya haroratini 10 °C ga oshirganda Vant-Goff qoidasiga ko‘ra tezlik 2–4 marta ortadi.', togri: true, izoh: 'γ = 2…4 harorat koeffitsiyenti.' },
  { id: 'u18', tur: 'umumiy', matn: 'Metall bog‘i faqat nemetall kristallarida uchraydi.', togri: false, izoh: 'Metall bog‘i metallar va qotishmalarga xos.' },
  { id: 'u19', tur: 'umumiy', matn: 'Vodorodning eng og‘ir radioaktiv izotopi tritiy (³H) dir.', togri: true, izoh: '1 proton va 2 neytrondan iborat.' },
  { id: 'u20', tur: 'umumiy', matn: 'Dissotsiatsiya darajasi α doim 1 dan katta bo‘ladi.', togri: false, izoh: '0 ≤ α ≤ 1 (yoki 0% dan 100% gacha).' },
  { id: 'u21', tur: 'umumiy', matn: 'Guruhlarda yuqoridan pastga atom radiusi ortib boradi.', togri: true, izoh: 'Elektron qavatlar soni ko‘paygani sababli.' },
  { id: 'u22', tur: 'umumiy', matn: 'Neytral atomda protonlar soni elektronlar soniga teng emas.', togri: false, izoh: 'Neytral atomda p⁺ = e⁻ = Z (tartib raqami).' },
  { id: 'u23', tur: 'umumiy', matn: 'Ion bog‘ odatda faol metall va faol nemetall atomlari orasida hosil bo‘ladi.', togri: true, izoh: 'Masalan, NaCl, KF, CaO.' },
  { id: 'u24', tur: 'umumiy', matn: 'Massaning saqlanish qonuniga ko‘ra, yopiq idishda reaksiya massasi doim kamayadi.', togri: false, izoh: 'Reagentlar massasi mahsulotlar massasiga teng.' },
  { id: 'u25', tur: 'umumiy', matn: 'Qaytarilish jarayonida atom yoki ion elektron qabul qiladi.', togri: true, izoh: 'Oksidlanish darajasi pasayadi.' },
  { id: 'u26', tur: 'umumiy', matn: 'Elektroliz jarayonida katodda oksidlanish yuz beradi.', togri: false, izoh: 'Katodda (−) qaytarilish, anodda (+) oksidlanish kechadi.' },
  { id: 'u27', tur: 'umumiy', matn: 's-orbital sferik (shar) shaklga ega.', togri: true, izoh: 'p-orbital esa gantel (sakkizlik) shaklida.' },
  { id: 'u28', tur: 'umumiy', matn: 'Mendeleyev davriy jadvalida 1-davrda 8 ta element joylashgan.', togri: false, izoh: '1-davrda faqat 2 ta element bor: H va He.' },
  { id: 'u29', tur: 'umumiy', matn: 'Eritmadagi erigan moddaning massa ulushi ω = m(modda) / m(eritma).', togri: true, izoh: 'Foizda ifodalash uchun 100% ga ko‘paytiriladi.' },
  { id: 'u30', tur: 'umumiy', matn: 'Qattiq moddalarning suvda eruvchanligi bosim oshishi bilan keskin ortadi.', togri: false, izoh: 'Bosim asosan gazlarning eruvchanligiga kuchli ta’sir etadi.' },
  { id: 'u31', tur: 'umumiy', matn: 'Endotermik reaksiyalarda issiqlik yutiladi (−Q, ΔH > 0).', togri: true, izoh: 'Masalan, CaCO₃ ning termik parchalanishi.' },
  { id: 'u32', tur: 'umumiy', matn: 'Tuzlarning kislota va asos qoldig‘iga suv bilan ta’sirlashuvi polimerizatsiya deyiladi.', togri: false, izoh: 'Bu jarayon tuzlarning gidrolizi deyiladi.' },
  { id: 'u33', tur: 'umumiy', matn: 'Deyteriy (²H) yadrosida 1 proton va 1 neytron mavjud.', togri: true, izoh: 'Vodorodning barqaror og‘ir izotopi.' },
  { id: 'u34', tur: 'umumiy', matn: 'Olmos atom kristall panjaraga ega emas.', togri: false, izoh: 'Olmos va SiO₂ eng mashhur atom kristall panjarali moddalar.' },
  { id: 'u35', tur: 'umumiy', matn: 'Le-Shatelye prinsipiga ko‘ra tizim tashqi ta’sirni kamaytiruvchi tomonga siljiydi.', togri: true, izoh: 'Kimyoviy muvozanatning asosiy qonuniyati.' },
  { id: 'u36', tur: 'umumiy', matn: 'd-elementlar davriy jadvalning faqat 1- va 2-davrlarida joylashgan.', togri: false, izoh: 'd-elementlar 4-davrdan (Sc dan) boshlanadi.' },

  // ── Sifat reaksiyalar & Ranglar (36 ta: 18 to‘g‘ri, 18 yolg‘on) ──
  { id: 'r01', tur: 'reaksiya', matn: 'Fenolftalein ishqoriy muhitda pushti-malina rangga kiradi.', togri: true, izoh: 'Kislotali va neytral muhitda rangsiz.' },
  { id: 'r02', tur: 'reaksiya', matn: 'Metiloranj kislotali muhitda ko‘k rangga kiradi.', togri: false, izoh: 'Metiloranj kislotada qizil-pushti, ishqorda sariq bo‘ladi.' },
  { id: 'r03', tur: 'reaksiya', matn: 'AgCl oq tvorogsimon cho‘kma bo‘lib, HNO₃ da erimaydi.', togri: true, izoh: 'Xlorid ionlari (Cl⁻) uchun sifat reaksiya.' },
  { id: 'r04', tur: 'reaksiya', matn: 'AgI oq rangli cho‘kma.', togri: false, izoh: 'AgI sariq rangli cho‘kma (AgBr och sariq).' },
  { id: 'r05', tur: 'reaksiya', matn: 'CuSO₄ eritmasi tarkibidagi Cu²⁺ ioni tufayli ko‘k-havo rangda.', togri: true, izoh: 'Suvsiz CuSO₄ esa oq kukun.' },
  { id: 'r06', tur: 'reaksiya', matn: 'Lakmus ishqoriy muhitda qizil rang beradi.', togri: false, izoh: 'Lakmus kislotada qizil, ishqorda ko‘k rangda.' },
  { id: 'r07', tur: 'reaksiya', matn: 'PbS va CuS qora rangli sulfid cho‘kmalardir.', togri: true, izoh: 'H₂S gazini aniqlashda qo‘llaniladi.' },
  { id: 'r08', tur: 'reaksiya', matn: 'Fe²⁺ ionlari KSCN (kaliy rodanid) bilan to‘q qizil rang beradi.', togri: false, izoh: 'Qon-qizil rangni Fe³⁺ ionlari beradi (Fe(SCN)₃).' },
  { id: 'r09', tur: 'reaksiya', matn: 'CO₂ gazini ohakli suvdan o‘tkazganda CaCO₃ oq cho‘kma tushadi.', togri: true, izoh: 'Ortiqcha CO₂ da cho‘kma Ca(HCO₃)₂ ga o‘tib eriydi.' },
  { id: 'r10', tur: 'reaksiya', matn: 'Natriy ionlari alangani yashil rangga bo‘yaydi.', togri: false, izoh: 'Natriy — sariq, kaliy — binafsha, mis — yashil.' },
  { id: 'r11', tur: 'reaksiya', matn: 'Oltin (Au) va platina (Pt) «podshoh arog‘i»da eriydi.', togri: true, izoh: '3 hajm kons. HCl + 1 hajm kons. HNO₃ aralashmasi.' },
  { id: 'r12', tur: 'reaksiya', matn: 'NO₂ gazi rangsiz va hidsiz gaz.', togri: false, izoh: 'NO₂ qo‘ng‘ir (qizg‘ish-jigarrang), o‘tkir hidli zaharli gaz.' },
  { id: 'r13', tur: 'reaksiya', matn: 'Mg(OH)₂ suvda kam eriydigan oq rangli asos.', togri: true, izoh: 'Tibbiyotda oshqozon kislotasini kamaytirishda ishlatiladi.' },
  { id: 'r14', tur: 'reaksiya', matn: 'Mis (Cu) suyultirilgan HCl kislotadan vodorod siqib chiqaradi.', togri: false, izoh: 'Cu elektrokimyoviy qatorda H dan o‘ngda turadi.' },
  { id: 'r15', tur: 'reaksiya', matn: 'H₂S (vodorod sulfid) chirigan tuxum hidiga ega.', togri: true, izoh: 'H₂S zaharli gaz; suvli eritmasi kuchsiz ikki asosli sulfid kislota.' },
  { id: 'r16', tur: 'reaksiya', matn: 'Kaliy permanganat (KMnO₄) eritmasi rangsiz.', togri: false, izoh: 'KMnO₄ eritmasi to‘q binafsha-pushti rangda.' },
  { id: 'r17', tur: 'reaksiya', matn: 'Neytrallash reaksiyasi natijasida tuz va suv hosil bo‘ladi.', togri: true, izoh: 'Masalan: HCl + NaOH → NaCl + H₂O.' },
  { id: 'r18', tur: 'reaksiya', matn: 'Ag₂O ning ammiakli eritmasi aldegid bilan qizil mis cho‘kmasi hosil qiladi.', togri: false, izoh: 'Kumush ionlari (Ag⁺) qaytarilib devorda «kumush ko‘zgu» qatlami hosil bo‘ladi.' },
  { id: 'r19', tur: 'reaksiya', matn: 'NO gazi havo kislorodi bilan darhol qo‘ng‘ir NO₂ ga aylanadi.', togri: true, izoh: '2NO + O₂ → 2NO₂.' },
  { id: 'r20', tur: 'reaksiya', matn: 'Temirning zanglashi qaytarilish reaksiyasiga kiradi.', togri: false, izoh: 'Zanglash — temirning kislorod va namlikda oksidlanishi.' },
  { id: 'r21', tur: 'reaksiya', matn: 'Kaliy (K⁺) ionlari alangani binafsha rangga bo‘yaydi.', togri: true, izoh: 'Kobalt oynadan qaralganda aniq ko‘rinadi.' },
  { id: 'r22', tur: 'reaksiya', matn: 'Ag₃PO₄ oq rangli cho‘kma.', togri: false, izoh: 'Kumush ortofosfat (Ag₃PO₄) yorqin sariq cho‘kma.' },
  { id: 'r23', tur: 'reaksiya', matn: 'Cu(OH)₂ yangi cho‘ktirilganda havo rang-ko‘k cho‘kma hosil qiladi.', togri: true, izoh: 'Qizdirilganda qora CuO ga aylanadi.' },
  { id: 'r24', tur: 'reaksiya', matn: 'Zn(OH)₂ yorqin qizil rangli cho‘kma.', togri: false, izoh: 'Rux gidroksid — oq rangli amfoter cho‘kma.' },
  { id: 'r25', tur: 'reaksiya', matn: 'Aldegidlar Cu(OH)₂ bilan qizdirilganda qizil Cu₂O cho‘kmasi beradi.', togri: true, izoh: 'Avval sariq CuOH, keyin g‘isht-qizil Cu₂O tushadi.' },
  { id: 'r26', tur: 'reaksiya', matn: 'Fe(OH)₂ to‘q ko‘k rangli cho‘kma.', togri: false, izoh: 'Fe(OH)₂ och yashil-kulrang; havoda qo‘ng‘ir Fe(OH)₃ ga oksidlanadi.' },
  { id: 'r27', tur: 'reaksiya', matn: 'Vodorod va kislorodning 2:1 hajmiy aralashmasi «qaldiroq gaz» deyiladi.', togri: true, izoh: 'O‘t oldirilganda portlash bilan suv hosil qiladi.' },
  { id: 'r28', tur: 'reaksiya', matn: 'Ammiak (NH₃) gazi nam qizil lakmus qog‘ozini oqartiradi.', togri: false, izoh: 'NH₃ ishqoriy muhit yaratib qizil lakmusni ko‘k rangga bo‘yaydi.' },
  { id: 'r29', tur: 'reaksiya', matn: 'HCl va NH₃ bug‘lari uchrashganda oq tutun (NH₄Cl) hosil bo‘ladi.', togri: true, izoh: 'NH₃ + HCl → NH₄Cl (qattiq mayda kristallar).' },
  { id: 'r30', tur: 'reaksiya', matn: 'Xlor (Cl₂) gazi rangsiz va shirin hidli.', togri: false, izoh: 'Xlor — sariq-yashil rangli, bo‘g‘uvchi o‘tkir hidli zaharli gaz.' },
  { id: 'r31', tur: 'reaksiya', matn: 'Al(OH)₃ yangi cho‘kkanida oq jelesimon cho‘kma.', togri: true, izoh: 'Ham kislotada, ham NaOH ortiqchasida eriydi.' },
  { id: 'r32', tur: 'reaksiya', matn: 'Kalsiy (Ca²⁺) ionlari alangani ko‘k rangga bo‘yaydi.', togri: false, izoh: 'Kalsiy ionlari alangani g‘isht-qizil rangga bo‘yaydi.' },
  { id: 'r33', tur: 'reaksiya', matn: 'SO₂ gazi kaliy permanganat (KMnO₄) eritmasini rangsizlantiradi.', togri: true, izoh: 'SO₂ qaytaruvchi xossasini namoyon etadi.' },
  { id: 'r34', tur: 'reaksiya', matn: 'CuSO₄·5H₂O (ko‘k tosh) qizdirilganda yorqin qizil kukunga aylanadi.', togri: false, izoh: 'Suvsizlanib oq rangli CuSO₄ kukuniga aylanadi.' },
  { id: 'r35', tur: 'reaksiya', matn: 'Kumush (Ag) suyultirilgan sulfat kislotadan vodorod ajratmaydi.', togri: true, izoh: 'Ag elektrokimyoviy qatorda H dan o‘ngda joylashgan.' },
  { id: 'r36', tur: 'reaksiya', matn: 'Kraxmal oq rangli bo‘lib, yod bilan sariq rang beradi.', togri: false, izoh: 'Kraxmal yod eritmasi ta’sirida to‘q ko‘k rangga kiradi.' },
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

export function haqiqatRaundYasa(seed, soni = HAQIQAT_SAVOL_SONI, korilganIdlar = []) {
  const rnd = mulberry32(Number(seed) || 1)
  let tartiblangan
  if (Array.isArray(korilganIdlar) && korilganIdlar.length > 0) {
    const korilganSet = new Set(korilganIdlar)
    const yangi = HAQIQAT_FAKTLAR.filter((f) => !korilganSet.has(f.id))
    const eski = HAQIQAT_FAKTLAR.filter((f) => korilganSet.has(f.id))
    tartiblangan = [...aralashtir(yangi, rnd), ...aralashtir(eski, rnd)]
  } else {
    tartiblangan = aralashtir(HAQIQAT_FAKTLAR, rnd)
  }
  return tartiblangan.slice(0, Math.min(soni, HAQIQAT_FAKTLAR.length))
}

export function haqiqatKlientSavollari(savollar = []) {
  return savollar.map((s, idx) => ({
    idx,
    id: s.id,
    tur: s.tur,
    matn: s.matn,
  }))
}

export function haqiqatComboMulti(combo) {
  if (combo >= 10) return 5
  if (combo >= 6) return 3
  if (combo >= 3) return 2
  return 1
}

export function haqiqatSavolMuddatiMs(indeks = 0) {
  return Math.max(4500, 8000 - Math.max(0, Number(indeks) || 0) * 180)
}

export function haqiqatBallHisobla(javoblar = [], serverSavollar = []) {
  let togriSoni = 0
  let xatoSoni = 0
  let combo = 0
  let maxCombo = 0
  let ball = 0
  let jon = HAQIQAT_JON_SONI
  const ishlatilgan = new Set()

  for (const j of Array.isArray(javoblar) ? javoblar : []) {
    if (jon <= 0) break
    const idx = Number(j?.idx)
    if (!Number.isInteger(idx) || idx < 0 || idx >= serverSavollar.length) continue
    if (ishlatilgan.has(idx)) continue
    ishlatilgan.add(idx)

    const savol = serverSavollar[idx]
    const tanlov = j?.tanlov === true ? true : j?.tanlov === false ? false : null
    const vaqtMs = Math.max(0, Math.min(15_000, Number(j?.serverVaqtMs ?? j?.vaqtMs) || 4000))

    if (tanlov !== null && tanlov === savol.togri) {
      togriSoni += 1
      combo += 1
      if (combo > maxCombo) maxCombo = combo
      const multi = haqiqatComboMulti(combo)
      const tezBonus = vaqtMs <= 2500 ? 5 : 0
      ball += 10 * multi + tezBonus
    } else {
      xatoSoni += 1
      combo = 0
      jon -= 1
    }
  }

  const lpMiqdor = togriSoni >= 14 ? 2 : togriSoni >= 6 ? 1 : 0
  return { togriSoni, xatoSoni, maxCombo, ball, jon, lpMiqdor }
}
