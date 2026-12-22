// lib/ilova-sirli-element.js
// Sirli element (60 ta asosiy maktab va olimpiada kimyo elementi) server bazasi va verifikatori:
// - Barcha 60 ta elementning 3 pog'onali ishoralari va javoblari faqat serverda saqlanadi
// - Hech bir ishorada element nomi, belgisi yoki bevosita lotin ildizi oshkor qilinmaydi
// - HMAC-SHA256 imzoli raund tokeni (ishora bosqichi 1->2->3 va 4 variant serverda muhrlanadi)
import crypto from 'node:crypto'

export const SIRLI_ELEMENTLAR = [
  // === 1-DAVR (2 ta) ===
  {
    z: 1, belgi: 'H', nom: 'Vodorod', davr: 1, guruh: 1, guruh8: 'IA', massa: 1.008, qobiq: [1], toifa: 'Metallmas',
    ishora1: 'Koinotdagi eng keng tarqalgan kimyoviy element bo‘lib, yulduzlardagi termoyadro sintezi uchun asosiy yoqilg‘i hisoblanadi.',
    ishora2: '1-davr, IA guruh; elektron qobig‘i 1; oksidlanish darajasi +1 va gidridlarda −1 bo‘ladi.',
    ishora3: 'Atom raqami 1. Suv molekulasida uning ikkita atomi bitta kislorod bilan bog‘langan.',
    izoh: 'Eng yengil kimyoviy element; suv (H₂O) va barcha kislotalar tarkibida uchraydi.',
  },
  {
    z: 2, belgi: 'He', nom: 'Geliy', davr: 1, guruh: 18, guruh8: 'VIIIA', massa: 4.003, qobiq: [2], toifa: 'Inert gaz',
    ishora1: 'Mutlaq nolga yaqin haroratda ham oddiy bosimda qotmaydigan, suyultirilishi eng qiyin bo‘lgan gaz.',
    ishora2: '1-davr, VIIIA guruh; to‘liq to‘lgan 2 elektronli qobiqqa ega, kimyoviy birikmalar hosil qilmaydi.',
    ishora3: 'Atom raqami 2. Havodan yengil va yonmaydigan bo‘lgani uchun havo sharlarini to‘ldirishda ishlatiladi.',
    izoh: 'Avval Quyosh spektrida kashf etilgan birinchi inert gaz; MRI magnitlarini sovitishda qo‘llanadi.',
  },

  // === 2-DAVR (8 ta) ===
  {
    z: 3, belgi: 'Li', nom: 'Litiy', davr: 2, guruh: 1, guruh8: 'IA', massa: 6.94, qobiq: [2, 1], toifa: 'Ishqoriy metall',
    ishora1: 'Barcha metallar orasida eng kichik zichlikka ega bo‘lib, kerosin sirtida ham suzib yuradi.',
    ishora2: '2-davr, IA guruh; elektron qobig‘i 2, 1; tuzlari alangani to‘q qirmizi rangga bo‘yaydi.',
    ishora3: 'Atom raqami 3. Smartfon va elektromobillarning qayta zaryadlanuvchi batareyalarida asosiy ion vazifasini bajaradi.',
    izoh: 'Eng yengil metall (zichligi 0.53 g/sm³); zamonaviy akkumulyatorlarning asosiy elementi.',
  },
  {
    z: 4, belgi: 'Be', nom: 'Berilliy', davr: 2, guruh: 2, guruh8: 'IIA', massa: 9.012, qobiq: [2, 2], toifa: 'Ishqoriy-yer metalli',
    ishora1: 'Zumrad va akvamarin qimmatbaho toshlari tarkibiga kiruvchi, rentgen nurlarini yaxshi o‘tkazadigan yengil metall.',
    ishora2: '2-davr, IIA guruh; elektron qobig‘i 2, 2; o‘z guruhidagi boshqa metallardan farqli o‘laroq oksidi va gidroksidi amfoter.',
    ishora3: 'Atom raqami 4. Kosmik teleskoplar oynasi va rentgen trubkasi darchalarida ishlatiladi.',
    izoh: 'II guruhdagi yagona amfoter metall; yengil, qattiq va issiqlikka chidamli.',
  },
  {
    z: 5, belgi: 'B', nom: 'Bor', davr: 2, guruh: 13, guruh8: 'IIIA', massa: 10.81, qobiq: [2, 3], toifa: 'Metalloid',
    ishora1: 'Yadro reaktorlarida ortiqcha neytronlarni yutuvchi tayoqchalarda va yuqori haroratga chidamli kimyoviy shishalarda ishlatiladi.',
    ishora2: '2-davr, IIIA guruh; elektron qobig‘i 2, 3; guruhdagi yagona metallmas-metalloid, kuchsiz kislota hosil qiladi.',
    ishora3: 'Atom raqami 5. Kimyoviy kolbalar tayyorlanadigan issiqbardosh shishaning asosiy qo‘shimchasi.',
    izoh: 'Qattiq metalloid; issiqqa chidamli laboratoriya shishalari va antiseptik kislota tarkibida uchraydi.',
  },
  {
    z: 6, belgi: 'C', nom: 'Uglerod', davr: 2, guruh: 14, guruh8: 'IVA', massa: 12.01, qobiq: [2, 4], toifa: 'Metallmas',
    ishora1: 'Uzun zanjirlar va halqalar hosil qilish qobiliyati tufayli millionlab organik birikmalarning skeletini tashkil etadi.',
    ishora2: '2-davr, IVA guruh; elektron qobig‘i 2, 4; bir xil atomlardan o‘ta qattiq va o‘ta yumshoq allotropik shakllar beradi.',
    ishora3: 'Atom raqami 6. Olmos, grafit va ko‘mir aynan shu elementning turli shakllaridir.',
    izoh: 'Hayot kimyosining asosi; olmos, grafit, fulleren va grafen allotropik shakllariga ega.',
  },
  {
    z: 7, belgi: 'N', nom: 'Azot', davr: 2, guruh: 15, guruh8: 'VA', massa: 14.01, qobiq: [2, 5], toifa: 'Metallmas',
    ishora1: 'Ikki atomli molekulasi mustahkam uch karrali kovalent bog‘ bilan bog‘langan bo‘lib, oqsillar va nuklein kislotalar tarkibiga kiradi.',
    ishora2: '2-davr, VA guruh; elektron qobig‘i 2, 5; oksidlanish darajasi −3 dan +5 gacha o‘zgaradi.',
    ishora3: 'Atom raqami 7. Quruq havo hajmining qariyb 78 foizini tashkil qiluvchi rangsiz gaz.',
    izoh: 'Havoning asosiy qismi (78%); mineral o‘g‘itlar va tirik organizmlardagi oqsillar uchun zarur.',
  },
  {
    z: 8, belgi: 'O', nom: 'Kislorod', davr: 2, guruh: 16, guruh8: 'VIA', massa: 16.0, qobiq: [2, 6], toifa: 'Metallmas',
    ishora1: 'Yer qobig‘ida massa bo‘yicha eng ko‘p tarqalgan element bo‘lib, stratosferada ultrabinafsha nurni tutuvchi uch atomli qatlam hosil qiladi.',
    ishora2: '2-davr, VIA guruh; elektron qobig‘i 2, 6; deyarli barcha birikmalarda −2 oksidlanish darajasini namoyon etadi.',
    ishora3: 'Atom raqami 8. Nafas olish va yonish jarayonlari uchun zarur gaz; uch atomli shakli ozon.',
    izoh: 'Yer qobig‘ining 46% massasini tashkil etadi; ikki atomli shakli (O₂) hayot uchun zarur.',
  },
  {
    z: 9, belgi: 'F', nom: 'Ftor', davr: 2, guruh: 17, guruh8: 'VIIA', massa: 19.0, qobiq: [2, 7], toifa: 'Galogen',
    ishora1: 'Davriy jadvaldagi eng kuchli oksidlovchi va elektrmanfiyligi eng yuqori bo‘lgan element; hatto suvni ham yondirib kislorod chiqaradi.',
    ishora2: '2-davr, VIIA guruh; elektron qobig‘i 2, 7; birikmalarida faqat −1 oksidlanish darajasiga ega bo‘ladi.',
    ishora3: 'Atom raqami 9. Tish emalini mustahkamlovchi pastalar va yopishmaydigan teflon qoplama tarkibida uchraydi.',
    izoh: 'Poling shkalasi bo‘yicha elektrmanfiyligi 3.98 — barcha elementlar ichida eng faol metallmas.',
  },
  {
    z: 10, belgi: 'Ne', nom: 'Neon', davr: 2, guruh: 18, guruh8: 'VIIIA', massa: 20.18, qobiq: [2, 8], toifa: 'Inert gaz',
    ishora1: 'Past bosimli gaz razryadli shisha naychalardan elektr toki o‘tkazilganda o‘ziga xos yorqin qizg‘ish-zarg‘aldoq nur sochadi.',
    ishora2: '2-davr, VIIIA guruh; tashqi qobig‘ida 8 ta elektron (2, 8) joylashgan, barqaror oktetga ega.',
    ishora3: 'Atom raqami 10. Tungi shahar reklama chiroqlarida keng qo‘llaniladigan rangsiz inert gaz.',
    izoh: 'Koinotda tarqalishi bo‘yicha beshinchi element; yorug‘lik naychalarida qizil-to‘q sariq nur beradi.',
  },

  // === 3-DAVR (8 ta) ===
  {
    z: 11, belgi: 'Na', nom: 'Natriy', davr: 3, guruh: 1, guruh8: 'IA', massa: 22.99, qobiq: [2, 8, 1], toifa: 'Ishqoriy metall',
    ishora1: 'Pichoq bilan kesiladigan yumshoq kumushrang metall; suvga tashlanganda sharsimon erib, tez harakatlanadi va vodorod ajratadi.',
    ishora2: '3-davr, IA guruh; elektron qobig‘i 2, 8, 1; tuzlari alangani yorqin sariq rangga bo‘yaydi.',
    ishora3: 'Atom raqami 11. Osh tuzi va iste’mol sodasi tarkibidagi musbat zaryadli metall ioni.',
    izoh: 'Kuchli ishqoriy metall; ko‘cha chiroqlarida sariq nur beruvchi lampalarda va osh tuzida uchraydi.',
  },
  {
    z: 12, belgi: 'Mg', nom: 'Magniy', davr: 3, guruh: 2, guruh8: 'IIA', massa: 24.31, qobiq: [2, 8, 2], toifa: 'Ishqoriy-yer metalli',
    ishora1: 'Yashil o‘simliklardagi fotosintez pigmenti — xlorofill molekulasining markazida aynan shu elementning ioni joylashgan.',
    ishora2: '3-davr, IIA guruh; elektron qobig‘i 2, 8, 2; yondirilganda ko‘zni qamashtiruvchi oq yorug‘lik bilan yonadi.',
    ishora3: 'Atom raqami 12. Dengiz suvida ko‘p uchraydigan, samolyotsozlikda ishlatiladigan yengil metall.',
    izoh: 'Xlorofill markazidagi metall; yonishi ko‘zni qamashtiruvchi oq chiroq (signal raketalari) beradi.',
  },
  {
    z: 13, belgi: 'Al', nom: 'Alyuminiy', davr: 3, guruh: 13, guruh8: 'IIIA', massa: 26.98, qobiq: [2, 8, 3], toifa: 'Metall',
    ishora1: 'Yer qobig‘ida eng ko‘p tarqalgan metall; havoda sirti darhol yupqa va mustahkam oksid pardasi bilan qoplanib zanglashdan himoyalanadi.',
    ishora2: '3-davr, IIIA guruh; elektron qobig‘i 2, 8, 3; ham kislotalar, ham ishqorlar bilan reaksiyaga kirishuvchi amfoter metall.',
    ishora3: 'Atom raqami 13. Boksit rudasidan olinadi; oshxona folgasi va samolyot korpusi shu metalldan yasaladi.',
    izoh: 'Yer qobig‘ining 8% ini tashkil etuvchi yengil amfoter metall; aviatsiya va elektrotexnikada muhim.',
  },
  {
    z: 14, belgi: 'Si', nom: 'Kremniy', davr: 3, guruh: 14, guruh8: 'IVA', massa: 28.09, qobiq: [2, 8, 4], toifa: 'Metalloid',
    ishora1: 'Yer qobig‘ida tarqalishi bo‘yicha kisloroddan keyin ikkinchi o‘rinda turadi; qum, kvars va granitning asosiy tarkibiy qismi.',
    ishora2: '3-davr, IVA guruh; elektron qobig‘i 2, 8, 4; yuqori tozalikdagi kristalli shakli elektronikaning bosh yarimo‘tkazgichi.',
    ishora3: 'Atom raqami 14. Kompyuter protsessorlari, mikrochiplar va quyosh panellari shu elementdan yasaladi.',
    izoh: 'Zamonaviy raqamli texnologiya va silikat sanoati (shisha, sement) poydevori.',
  },
  {
    z: 15, belgi: 'P', nom: 'Fosfor', davr: 3, guruh: 15, guruh8: 'VA', massa: 30.97, qobiq: [2, 8, 5], toifa: 'Metallmas',
    ishora1: 'Oq shakli qorong‘ida asta oksidlanib xira yashil nur taratadi va havoda o‘z-o‘zidan alangalanib ketishi mumkin.',
    ishora2: '3-davr, VA guruh; elektron qobig‘i 2, 8, 5; DNK va hujayra energiya tashuvchisi ATF tarkibida uchraydi.',
    ishora3: 'Atom raqami 15. Gugurt qutisining yon chizig‘ida uning qizil allotropik shakli ishlatiladi.',
    izoh: 'Oq, qizil va qora allotropik shakllarga ega; suyak, DNK va mineral o‘g‘itlarning muhim qismi.',
  },
  {
    z: 16, belgi: 'S', nom: 'Oltingugurt', davr: 3, guruh: 16, guruh8: 'VIA', massa: 32.06, qobiq: [2, 8, 6], toifa: 'Metallmas',
    ishora1: 'Tabiatda vulqon kraterlari atrofida sakkiz atomli toj shaklidagi sariq kristallar holida uchraydi; kauchukni vulkanizatsiya qilishda zarur.',
    ishora2: '3-davr, VIA guruh; elektron qobig‘i 2, 8, 6; ko‘k alanga bilan yonib, o‘tkir hidli gaz hosil qiladi.',
    ishora3: 'Atom raqami 16. Qora porox, gugurt kallagi va kimyo sanoatining bosh kislotasi ishlab chiqarishida ishlatiladi.',
    izoh: 'Sariq kristall metallmas; sulfat kislota ishlab chiqarish va rezina vulkanizatsiyasining asosi.',
  },
  {
    z: 17, belgi: 'Cl', nom: 'Xlor', davr: 3, guruh: 17, guruh8: 'VIIA', massa: 35.45, qobiq: [2, 8, 7], toifa: 'Galogen',
    ishora1: 'Havodan 2.5 marta og‘ir, bo‘g‘uvchi sarg‘ish-yashil gaz; ichimlik suvi va basseynlarni mikroblardan tozalashda ishlatiladi.',
    ishora2: '3-davr, VIIA guruh; elektron qobig‘i 2, 8, 7; atom massasi ikki tabiiy izotopi tufayli 35.5 ga yaqin.',
    ishora3: 'Atom raqami 17. Osh tuzi va oshqozon shirasidagi kuchli kislota tarkibidagi manfiy ion.',
    izoh: 'Kuchli oksidlovchi galogen; osh tuzi (NaCl), PVX plastmassa va zararsizlantirishda qo‘llanadi.',
  },
  {
    z: 18, belgi: 'Ar', nom: 'Argon', davr: 3, guruh: 18, guruh8: 'VIIIA', massa: 39.95, qobiq: [2, 8, 8], toifa: 'Inert gaz',
    ishora1: 'Yer atmosferasida azot va kisloroddan keyin uchinchi eng ko‘p uchraydigan gaz (qariyb 0.93%); metallarni payvandlashda himoya muhiti yaratadi.',
    ishora2: '3-davr, VIIIA guruh; elektron qobig‘i 2, 8, 8; cho‘g‘lanma lampa tolasi yonib ketmasligi uchun ichiga to‘ldiriladi.',
    ishora3: 'Atom raqami 18. Nomi yunoncha «harakatsiz, erinchoq» ma’nosini beruvchi inert gaz.',
    izoh: 'Havodagi eng ko‘p inert gaz; deraza paketlarida issiqlik saqlash va payvandlashda ishlatiladi.',
  },

  // === 4-DAVR (18 ta) ===
  {
    z: 19, belgi: 'K', nom: 'Kaliy', davr: 4, guruh: 1, guruh8: 'IA', massa: 39.1, qobiq: [2, 8, 8, 1], toifa: 'Ishqoriy metall',
    ishora1: 'Suv bilan shiddatli reaksiyaga kirishib, ajralgan vodorodni o‘sha zahoti binafsha alanga bilan yoqib yuboradigan yumshoq metall.',
    ishora2: '4-davr, IA guruh; elektron qobig‘i 2, 8, 8, 1; nerv impulslari uzatilishi va o‘simliklar o‘sishi uchun hayotiy zarur.',
    ishora3: 'Atom raqami 19. Banan, kartoshka va quritilgan o‘rikda ionlari ko‘p uchraydi.',
    izoh: 'Faol ishqoriy metall; alangani binafsha rangga bo‘yaydi, o‘g‘itlar va tirik hujayralar uchun muhim.',
  },
  {
    z: 20, belgi: 'Ca', nom: 'Kalsiy', davr: 4, guruh: 2, guruh8: 'IIA', massa: 40.08, qobiq: [2, 8, 8, 2], toifa: 'Ishqoriy-yer metalli',
    ishora1: 'Ohaktosh, bo‘r, marmar va gips jinslarining asosini tashkil etuvchi metall; suvning qattiqligiga ham sabab bo‘ladi.',
    ishora2: '4-davr, IIA guruh; elektron qobig‘i 2, 8, 8, 2; alangani g‘isht-qizil rangga bo‘yaydi.',
    ishora3: 'Atom raqami 20. Inson suyaklari, tishlari va sut mahsulotlarida mo‘l uchraydigan metall.',
    izoh: 'Suyak to‘qimasi va qurilish materiallari (ohak, sement, gips) ning asosiy elementi.',
  },
  {
    z: 21, belgi: 'Sc', nom: 'Skandiy', davr: 4, guruh: 3, guruh8: 'IIIB', massa: 44.96, qobiq: [2, 8, 9, 2], toifa: 'O‘tish metalli',
    ishora1: 'Mendeleyev davriy jadvalda «ekabor» nomi bilan oldindan bashorat qilib ketgan, keyinroq Shimoliy Yevropada kashf etilgan birinchi d-element.',
    ishora2: '4-davr, IIIB guruh; elektron qobig‘i 2, 8, 9, 2; birikmalarida faqat +3 oksidlanish darajasini ko‘rsatadi.',
    ishora3: 'Atom raqami 21. Sport velosipedlari va samolyot qotishmalarini o‘ta mustahkam qilish uchun oz miqdorda qo‘shiladi.',
    izoh: 'Birinchi o‘tish (3d) elementi; Mendeleyev bashoratini aniq tasdiqlagan tarixiy metall.',
  },
  {
    z: 22, belgi: 'Ti', nom: 'Titan', davr: 4, guruh: 4, guruh8: 'IVB', massa: 47.87, qobiq: [2, 8, 10, 2], toifa: 'O‘tish metalli',
    ishora1: 'Po‘latdek mustahkam, lekin undan qariyb ikki marta yengil; dengiz suviga chidamli va inson to‘qimalari bilan to‘liq moslashadi.',
    ishora2: '4-davr, IVB guruh; elektron qobig‘i 2, 8, 10, 2; dioksidi dunyodagi eng yorqin oq bo‘yoq pigmenti sifatida qo‘llanadi.',
    ishora3: 'Atom raqami 22. Tibbiy suyak implantlari, raketa korpuslari va qimmat soat qoplamalarida ishlatiladi.',
    izoh: 'Korroziyaga o‘ta chidamli, yengil va biomoslashuvchan konstruksion o‘tish metalli.',
  },
  {
    z: 23, belgi: 'V', nom: 'Vanadiy', davr: 4, guruh: 5, guruh8: 'VB', massa: 50.94, qobiq: [2, 8, 11, 2], toifa: 'O‘tish metalli',
    ishora1: 'Suvli eritmalarida oksidlanish darajasiga qarab binafsha, yashil, ko‘k va sariq ranglarga kiradi; besh oksidi sulfat kislota ishlab chiqarishda bosh katalizator.',
    ishora2: '4-davr, VB guruh; elektron qobig‘i 2, 8, 11, 2; oksidlanish darajasi +2 dan +5 gacha o‘zgaradi.',
    ishora3: 'Atom raqami 23. Asbobsozlik va avtomobil kalitlarining zarbaga chidamli po‘lat qotishmalariga qo‘shiladi.',
    izoh: 'Sulfat kislota kontakt usulida V₂O₅ katalizatori va o‘ta mustahkam po‘latlar uchun zarur metall.',
  },
  {
    z: 24, belgi: 'Cr', nom: 'Xrom', davr: 4, guruh: 6, guruh8: 'VIB', massa: 52.0, qobiq: [2, 8, 13, 1], toifa: 'O‘tish metalli',
    ishora1: 'Nomi yunoncha «rang» so‘zidan olingan; yoqutga qizil, zumradga esa yashil tus beruvchi va zanglamas po‘lat sirtida himoya qatlami hosil qiluvchi metall.',
    ishora2: '4-davr, VIB guruh; elektron sakrashiga ega (2, 8, 13, 1 — 3d⁵ 4s¹); +2, +3 va +6 oksidlanish darajalarini beradi.',
    ishora3: 'Atom raqami 24. Avtomobil detallarini yaltiroq ko‘zgu qatlam bilan qoplashda va zanglamas po‘latda ishlatiladi.',
    izoh: 'Eng qattiq sof metallardan biri; birikmalari yashil, sariq, to‘q sariq va binafsha ranglarda bo‘ladi.',
  },
  {
    z: 25, belgi: 'Mn', nom: 'Marganes', davr: 4, guruh: 7, guruh8: 'VIIB', massa: 54.94, qobiq: [2, 8, 13, 2], toifa: 'O‘tish metalli',
    ishora1: 'Oksidlanish darajalari diapazoni juda keng (+2 dan +7 gacha); oliy oksidining kaliyli tuzi suvni to‘q binafsha rangga bo‘yovchi mashhur oksidlovchi.',
    ishora2: '4-davr, VIIB guruh; elektron qobig‘i 2, 8, 13, 2; dioksidi quruq batareykalarda va vodorod peroksid parchalanishida katalizator.',
    ishora3: 'Atom raqami 25. Uy dorixonasidagi binafsha tusli antiseptik kukun va mustahkam temiryo‘l relslari tarkibida bor.',
    izoh: 'KMnO₄ va MnO₂ kabi kuchli oksidlovchilar markazidagi o‘tish metalli; metallurgiyada muhim.',
  },
  {
    z: 26, belgi: 'Fe', nom: 'Temir', davr: 4, guruh: 8, guruh8: 'VIIIB', massa: 55.85, qobiq: [2, 8, 14, 2], toifa: 'O‘tish metalli',
    ishora1: 'Qon tarkibidagi gemoglobin oqsilida kislorodni bog‘laydi va Yer yadrosining asosiy qismini tashkil etuvchi ferromagnit metall.',
    ishora2: '4-davr, VIIIB guruh; elektron qobig‘i 2, 8, 14, 2; nam havoda qizg‘ish-qo‘ng‘ir zang hosil qiladi.',
    ishora3: 'Atom raqami 26. Cho‘yan va po‘lat ishlab chiqarishning tayanch metalli.',
    izoh: 'Insoniyat sivilizatsiyasining eng ko‘p ishlatiladigan metalli va qondagi kislorod tashuvchisi.',
  },
  {
    z: 27, belgi: 'Co', nom: 'Kobalt', davr: 4, guruh: 9, guruh8: 'VIIIB', massa: 58.93, qobiq: [2, 8, 15, 2], toifa: 'O‘tish metalli',
    ishora1: 'B₁₂ vitaminining markaziy atomi bo‘lib, qadimdan shisha va chinni idishlarga chuqur to‘q ko‘k rang berishda qo‘llaniladi.',
    ishora2: '4-davr, VIIIB guruh; elektron qobig‘i 2, 8, 15, 2; kuchli magnit xossali va yuqori haroratga chidamli o‘tish metalli.',
    ishora3: 'Atom raqami 27. Zamonaviy smartfon batareyalari katodi va doimiy magnitlar tarkibida ishlatiladi.',
    izoh: 'B₁₂ vitamini tarkibiga kiruvchi ferromagnit metall; mashhur to‘q ko‘k pigment manbai.',
  },
  {
    z: 28, belgi: 'Ni', nom: 'Nikel', davr: 4, guruh: 10, guruh8: 'VIIIB', massa: 58.69, qobiq: [2, 8, 16, 2], toifa: 'O‘tish metalli',
    ishora1: 'O‘simlik moylarini margaringa aylantirishda (gidrogenlash reaksiyalarida) asosiy katalizator; meteoritlarda temir bilan birga ko‘p uchraydi.',
    ishora2: '4-davr, VIIIB guruh; elektron qobig‘i 2, 8, 16, 2; suvli eritmadagi tuzlari chiroyli zumrad-yashil rangda bo‘ladi.',
    ishora3: 'Atom raqami 28. Tangalar, zanglamas po‘lat va qayta zaryadlanuvchi akkumulyatorlarda keng qo‘llanadi.',
    izoh: 'Korroziyaga chidamli ferromagnit metall; organik sintezda muhim gidrogenlash katalizatori.',
  },
  {
    z: 29, belgi: 'Cu', nom: 'Mis', davr: 4, guruh: 11, guruh8: 'IB', massa: 63.55, qobiq: [2, 8, 18, 1], toifa: 'O‘tish metalli',
    ishora1: 'Tabiatda tug‘ma holda uchraydigan qizg‘ish metall; nam havoda uzoq tursa yashil malaxit qatlami bilan qoplanadi.',
    ishora2: '4-davr, IB guruh; elektron sakrashiga ega (2, 8, 18, 1 — 3d¹⁰ 4s¹); suvli eritmadagi ionlari ko‘k rang beradi.',
    ishora3: 'Atom raqami 29. Elektr simlari, kabellar, bronza va latun qotishmalarining asosiy metalli.',
    izoh: 'Elektr tokini eng yaxshi o‘tkazuvchi metallardan biri; insoniyat eng qadimdan o‘zlashtirgan metall.',
  },
  {
    z: 30, belgi: 'Zn', nom: 'Rux', davr: 4, guruh: 12, guruh8: 'IIB', massa: 65.38, qobiq: [2, 8, 18, 2], toifa: 'O‘tish metalli',
    ishora1: 'Laboratoriyada kislota ta’sirida vodorod olishda ko‘p ishlatiladi; temir tunukalarni zanglashdan saqlash uchun uning qatlami bilan qoplanadi.',
    ishora2: '4-davr, IIB guruh; elektron qobig‘i 2, 8, 18, 2; oksidi va gidroksidi amfoter, doimiy +2 oksidlanish darajali.',
    ishora3: 'Atom raqami 30. Mis bilan latun qotishmasi hosil qiladi va oddiy barmoq batareykalar korpusida ishlatiladi.',
    izoh: 'Galvanizatsiya, latun qotishmasi va 300 dan ortiq fermentlar faoliyati uchun zarur amfoter metall.',
  },
  {
    z: 31, belgi: 'Ga', nom: 'Galliy', davr: 4, guruh: 13, guruh8: 'IIIA', massa: 69.72, qobiq: [2, 8, 18, 3], toifa: 'Metall',
    ishora1: 'Xona haroratida qattiq, lekin inson kaftida (29.8 °C da) darhol erib suyuq metallga aylanadigan g‘ayrioddiy element.',
    ishora2: '4-davr, IIIA guruh; elektron qobig‘i 2, 8, 18, 3; Mendeleyev tomonidan «ekaalyuminiy» sifatida bashorat qilingan.',
    ishora3: 'Atom raqami 31. Ko‘k va oq LED yoritgichlar hamda yuqori tezlikdagi mikrochiplarda ishlatiladi.',
    izoh: 'Kaft haroratida eriydigan (29.76 °C) metall; zamonaviy svetodiodlar (LED) texnologiyasi asosi.',
  },
  {
    z: 32, belgi: 'Ge', nom: 'Germaniy', davr: 4, guruh: 14, guruh8: 'IVA', massa: 72.63, qobiq: [2, 8, 18, 4], toifa: 'Metalloid',
    ishora1: 'Mendeleyev «ekasilitsiy» deb oldindan aniqlagan yarimo‘tkazgich; dunyodagi ilk tranzistorlar aynan shu element kristalidan yasalgan.',
    ishora2: '4-davr, IVA guruh; elektron qobig‘i 2, 8, 18, 4; infraqizil nurlarga shaffof bo‘lgani uchun tungi ko‘rish linzalarida qo‘llanadi.',
    ishora3: 'Atom raqami 32. Optik tolali aloqa kabellari va issiqlik kameralari (teplovizor) linzalarida ishlatiladi.',
    izoh: 'Kremniydan oldin birinchi tranzistorlarga asos bo‘lgan yarimo‘tkazgich metalloid.',
  },
  {
    z: 33, belgi: 'As', nom: 'Mishyak', davr: 4, guruh: 15, guruh8: 'VA', massa: 74.92, qobiq: [2, 8, 18, 5], toifa: 'Metalloid',
    ishora1: 'Tarixda kuchli zahar sifatida tanilgan, qizdirilganda sarimsoq hidini eslatuvchi bug‘ chiqarib to‘g‘ridan-to‘g‘ri sublimatsiyalanadigan metalloid.',
    ishora2: '4-davr, VA guruh; elektron qobig‘i 2, 8, 18, 5; oksidlanish darajasi −3, +3 va +5 bo‘ladi.',
    ishora3: 'Atom raqami 33. Zamonaviy lazer diodlari va tezkor yarimo‘tkazgich chiplarda galliy bilan birikma hosil qiladi.',
    izoh: 'Yarimo‘tkazgich texnikasida (GaAs) keng qo‘llaniladigan, birikmalari zaharli metalloid.',
  },
  {
    z: 34, belgi: 'Se', nom: 'Selen', davr: 4, guruh: 16, guruh8: 'VIA', massa: 78.97, qobiq: [2, 8, 18, 6], toifa: 'Metallmas',
    ishora1: 'Yorug‘lik tushganda elektr o‘tkazuvchanligi keskin ortadi (fotoo‘tkazuvchanlik), shu sababli ilk kserokopiya apparatlarida qo‘llanilgan.',
    ishora2: '4-davr, VIA guruh; elektron qobig‘i 2, 8, 18, 6; nomi yunoncha Oy ma’budasi sharafiga qo‘yilgan.',
    ishora3: 'Atom raqami 34. Inson organizmi uchun antioksidant mikroelement va shishaga qizil rang beruvchi qo‘shimcha.',
    izoh: 'Fotoelementlar, nusxa ko‘chirish barabanlari va antioksidant fermentlar tarkibiga kiruvchi metallmas.',
  },
  {
    z: 35, belgi: 'Br', nom: 'Brom', davr: 4, guruh: 17, guruh8: 'VIIA', massa: 79.9, qobiq: [2, 8, 18, 7], toifa: 'Galogen',
    ishora1: 'Xona haroratida suyuq holda mavjud bo‘ladigan yagona metallmas; qo‘ng‘ir-qizil og‘ir bug‘i o‘tkir badbo‘y hidga ega.',
    ishora2: '4-davr, VIIA guruh; elektron qobig‘i 2, 8, 18, 7; suvli eritmasi to‘yinmagan uglevodorodlarni rangsizlantirib aniqlaydi.',
    ishora3: 'Atom raqami 35. Organik kimyoda qo‘shbog‘ va uchbog‘ni aniqlovchi sarg‘ish-qo‘ng‘ir reaktiv.',
    izoh: 'Xona haroratida suyuq yagona metallmas; to‘yinmagan birikmalarga sifat reaktivi (bromli suv).',
  },
  {
    z: 36, belgi: 'Kr', nom: 'Kripton', davr: 4, guruh: 18, guruh8: 'VIIIA', massa: 83.8, qobiq: [2, 8, 18, 8], toifa: 'Inert gaz',
    ishora1: 'Nomi yunoncha «yashirin» degan ma’noni anglatadi; 1960–1983-yillarda 1 metr uzunlik etaloni aynan uning spektr chizig‘i bilan belgilangan.',
    ishora2: '4-davr, VIIIA guruh; elektron qobig‘i 2, 8, 18, 8; ftor bilan qiyinchilik bilan bo‘lsa-da birikma hosil qila oladi.',
    ishora3: 'Atom raqami 36. Aeroport uchish yo‘lagi chiroqlari va tezkor fotochaqnoqlarda ishlatiladigan og‘ir inert gaz.',
    izoh: 'Yorqin oq chaqnoq beruvchi inert gaz; bir paytlar xalqaro metr etaloniga asos bo‘lgan.',
  },

  // === 5-DAVR (11 ta) ===
  {
    z: 37, belgi: 'Rb', nom: 'Rubidiy', davr: 5, guruh: 1, guruh8: 'IA', massa: 85.47, qobiq: [2, 8, 18, 8, 1], toifa: 'Ishqoriy metall',
    ishora1: 'Spektridagi ikki yorqin to‘q qizil chiziq tufayli kashf etilgan, havoda o‘z-o‘zidan alangalanib ketadigan o‘ta faol yumshoq metall.',
    ishora2: '5-davr, IA guruh; elektron qobig‘i 2, 8, 18, 8, 1; erish harorati atigi 39.3 °C.',
    ishora3: 'Atom raqami 37. GPS sun’iy yo‘ldoshlaridagi o‘ta aniq atom soatlarida va vakuum lampalarda qo‘llanadi.',
    izoh: 'Kuchli ishqoriy metall; sun’iy yo‘ldosh navigatsiyasi atom soatlarida muhim o‘rin tutadi.',
  },
  {
    z: 38, belgi: 'Sr', nom: 'Stronsiy', davr: 5, guruh: 2, guruh8: 'IIA', massa: 87.62, qobiq: [2, 8, 18, 8, 2], toifa: 'Ishqoriy-yer metalli',
    ishora1: 'Shotlandiyadagi kichik qishloq sharafiga nomlangan; bayram mushakbozliklarida eng yorqin to‘q qizil alanga aynan uning tuzlaridan olinadi.',
    ishora2: '5-davr, IIA guruh; elektron qobig‘i 2, 8, 18, 8, 2; kimyoviy xossalari bo‘yicha kalsiy va bariy orasida turadi.',
    ishora3: 'Atom raqami 38. Qizil signal olovlari va qorong‘ida uzoq yonib turuvchi lyuminofor bo‘yoqlarda ishlatiladi.',
    izoh: 'Alangani yorqin qirmizi rangga bo‘yovchi ishqoriy-yer metalli; pirotexnikada keng qo‘llanadi.',
  },
  {
    z: 40, belgi: 'Zr', nom: 'Sirkoniy', davr: 5, guruh: 4, guruh8: 'IVB', massa: 91.22, qobiq: [2, 8, 18, 10, 2], toifa: 'O‘tish metalli',
    ishora1: 'Issiqlik neytronlarini deyarli yutmagani uchun atom elektr stansiyalari yoqilg‘i tayoqchalari qobig‘i shu metalldan tayyorlanadi.',
    ishora2: '5-davr, IVB guruh; elektron qobig‘i 2, 8, 18, 10, 2; dioksidi olmosga o‘xshash yaltiroq sun’iy tosh va keramik tish qoplamalarida qo‘llanadi.',
    ishora3: 'Atom raqami 40. Stomatologiyada mustahkam oq tish qoplamalari va zargarlikda olmos o‘rnini bosuvchi kristallarda mashhur.',
    izoh: 'Yadro energetikasi va stomatologik keramika uchun o‘ta chidamli o‘tish metalli.',
  },
  {
    z: 42, belgi: 'Mo', nom: 'Molibden', davr: 5, guruh: 6, guruh8: 'VIB', massa: 95.95, qobiq: [2, 8, 18, 13, 1], toifa: 'O‘tish metalli',
    ishora1: 'O‘simlik ildizidagi tugunak bakteriyalar havodagi azotni o‘zlashtirishi uchun aynan shu metall ferment markazida bo‘lishi shart.',
    ishora2: '5-davr, VIB guruh; elektron sakrashiga ega (2, 8, 18, 13, 1); erish harorati 2623 °C bo‘lgan qiyin eruvchi metall.',
    ishora3: 'Atom raqami 42. Disulfidi quruq moylash materiali sifatida va issiqqa chidamli po‘lat qotishmalarida ishlatiladi.',
    izoh: 'Azot fiksatsiyasi fermentlari uchun hayotiy mikroelement va yuqori haroratli po‘lat qo‘shimchasi.',
  },
  {
    z: 46, belgi: 'Pd', nom: 'Palladiy', davr: 5, guruh: 10, guruh8: 'VIIIB', massa: 106.4, qobiq: [2, 8, 18, 18], toifa: 'O‘tish metalli',
    ishora1: 'O‘z hajmidan 900 marta ko‘p vodorod gazini shimgich kabi yuta oladigan nodir qimmatbaho metall.',
    ishora2: '5-davr, VIIIB guruh; noyob elektron tuzilishga ega — tashqi 5s qobig‘i bo‘sh (2, 8, 18, 18).',
    ishora3: 'Atom raqami 46. Avtomobil gaz chiqarish tizimidagi katalitik neytralizatorlarda zararli gazlarni zararsizlantiradi.',
    izoh: 'Platina guruhi nodir metalli; vodorodni tozalash membranalari va avtokatalizatorlar asosi.',
  },
  {
    z: 47, belgi: 'Ag', nom: 'Kumush', davr: 5, guruh: 11, guruh8: 'IB', massa: 107.9, qobiq: [2, 8, 18, 18, 1], toifa: 'O‘tish metalli',
    ishora1: 'Barcha metallar orasida elektr tokini va issiqlikni eng yaxshi o‘tkazadi; vodorod sulfid bor havoda asta qorayib qoladi.',
    ishora2: '5-davr, IB guruh; elektron qobig‘i 2, 8, 18, 18, 1; nitrat tuzi xlorid ionini oq suzmasimon cho‘kma bilan aniqlaydi.',
    ishora3: 'Atom raqami 47. Ko‘zgu qoplamasi, antibakterial idishlar va zargarlik buyumlarida ishlatiladigan oq asil metall.',
    izoh: 'Eng yuqori elektr o‘tkazuvchanlikka ega asil metall; galogenid ionlarga asosiy sifat reaktivi.',
  },
  {
    z: 48, belgi: 'Cd', nom: 'Kadmiy', davr: 5, guruh: 12, guruh8: 'IIB', massa: 112.4, qobiq: [2, 8, 18, 18, 2], toifa: 'O‘tish metalli',
    ishora1: 'Rux rudalari bilan birga uchraydigan yumshoq zangori-oq og‘ir metall; sulfidi rassomlar ishlatadigan yorqin sariq bo‘yoq beradi.',
    ishora2: '5-davr, IIB guruh; elektron qobig‘i 2, 8, 18, 18, 2; doimiy +2 oksidlanish darajali, zaharli og‘ir metall.',
    ishora3: 'Atom raqami 48. Eski nikel-akkumulyatorlar va yadro reaktorlarining neytron yutuvchi tayoqchalarida qo‘llanilgan.',
    izoh: 'Neytronlarni kuchli yutuvchi yumshoq metall; zaharliligi sababli zamonaviy batareyalardan chiqarilmoqda.',
  },
  {
    z: 50, belgi: 'Sn', nom: 'Qalay', davr: 5, guruh: 14, guruh8: 'IVA', massa: 118.7, qobiq: [2, 8, 18, 18, 4], toifa: 'Metall',
    ishora1: 'Tayoqchasini bukkanda kristallar ishqalanishidan o‘ziga xos g‘ichirlagan «qichqiriq» tovush chiqaradi; qattiq sovuqda kulrang kukunga aylanib uvalanadi.',
    ishora2: '5-davr, IVA guruh; elektron qobig‘i 2, 8, 18, 18, 4; +2 va +4 oksidlanish darajalariga ega, 232 °C da eriydi.',
    ishora3: 'Atom raqami 50. Mis bilan bronza hosil qiladi; elektron platalarni kavsharlash (payka) va konserva bankalarida ishlatiladi.',
    izoh: 'Bronza davriga nom bergan oson eruvchi metall; elektronika kavsharlashida asosiy tarkibiy qism.',
  },
  {
    z: 51, belgi: 'Sb', nom: 'Surma', davr: 5, guruh: 15, guruh8: 'VA', massa: 121.8, qobiq: [2, 8, 18, 18, 5], toifa: 'Metalloid',
    ishora1: 'Suyuq holatdan qotganda suv kabi kengayadi, shu bois bosmaxona harflarini aniq quyishda qadimdan qo‘llanilgan.',
    ishora2: '5-davr, VA guruh; elektron qobig‘i 2, 8, 18, 18, 5; qadimiy Sharq kosmetikasida ko‘z qoraytiruvchi kukun sifatida ishlatilgan.',
    ishora3: 'Atom raqami 51. Qo‘rg‘oshin akkumulyator plastinalarini qattiqlashtirish va matolarni yonmas qilishda qo‘shiladi.',
    izoh: 'Qotganda kengayadigan kumushrang mo‘rt metalloid; qotishmalar va olovbardosh qo‘shimchalarda qo‘llanadi.',
  },
  {
    z: 53, belgi: 'I', nom: 'Yod', davr: 5, guruh: 17, guruh8: 'VIIA', massa: 126.9, qobiq: [2, 8, 18, 18, 7], toifa: 'Galogen',
    ishora1: 'Qizdirilganda erimasdan to‘g‘ridan-to‘g‘ri binafsha rangli bug‘ga aylanadi; kraxmal bilan uchrashganda eritmani to‘q ko‘k tusga kiritadi.',
    ishora2: '5-davr, VIIA guruh; elektron qobig‘i 2, 8, 18, 18, 7; metall yaltiroqligiga ega to‘q kulrang qattiq kristall.',
    ishora3: 'Atom raqami 53. Qalqonsimon bez gormonlari tarkibiga kiradi va spirtli eritmasi yaralarni zararsizlantirishda ishlatiladi.',
    izoh: 'Sublimatsiyalanuvchi qattiq galogen; qalqonsimon bez salomatligi va kraxmalga sifat reaktivi.',
  },
  {
    z: 54, belgi: 'Xe', nom: 'Ksenon', davr: 5, guruh: 18, guruh8: 'VIIIA', massa: 131.3, qobiq: [2, 8, 18, 18, 8], toifa: 'Inert gaz',
    ishora1: '1962-yilda inert gazlar ham kimyoviy birikma hosil qila olishini birinchi bo‘lib isbotlagan og‘ir gaz.',
    ishora2: '5-davr, VIIIA guruh; elektron qobig‘i 2, 8, 18, 18, 8; ftor va kislorod bilan barqaror kristall birikmalar beradi.',
    ishora3: 'Atom raqami 54. Zamonaviy avtomobil yorqin ko‘kish faralari va kosmik ion dvigatellarida ishlatiladi.',
    izoh: 'Birinchi marta kimyoviy birikmasi sintez qilingan og‘ir inert gaz; kuchli yoritkichlar va kosmosda qo‘llanadi.',
  },

  // === 6-DAVR (10 ta) ===
  {
    z: 55, belgi: 'Cs', nom: 'Seziy', davr: 6, guruh: 1, guruh8: 'IA', massa: 132.9, qobiq: [2, 8, 18, 18, 8, 1], toifa: 'Ishqoriy metall',
    ishora1: 'Xalqaro 1 soniya vaqt birligi aynan shu element atomining nurlanish tebranishlari asosida o‘lchanadi; tilla rangli juda yumshoq metall.',
    ishora2: '6-davr, IA guruh; elektron qobig‘i 2, 8, 18, 18, 8, 1; barqaror elementlar orasida elektrmanfiyligi eng past va eng faol metall.',
    ishora3: 'Atom raqami 55. Atigi 28.5 °C da eriydi va suv bilan portlash darajasida shiddatli reaksiyaga kirishadi.',
    izoh: 'Eng kuchli qaytaruvchi barqaror metall; dunyodagi eng aniq atom soatlari asosi.',
  },
  {
    z: 56, belgi: 'Ba', nom: 'Bariy', davr: 6, guruh: 2, guruh8: 'IIA', massa: 137.3, qobiq: [2, 8, 18, 18, 8, 2], toifa: 'Ishqoriy-yer metalli',
    ishora1: 'Eriydigan tuzlari zaharli, ammo erimaydigan sulfati rentgen nurlarini kuchli yutgani uchun oshqozon-ichak tekshiruvida ichiriladi.',
    ishora2: '6-davr, IIA guruh; elektron qobig‘i 2, 8, 18, 18, 8, 2; alangani yorqin yashil rangga bo‘yaydi.',
    ishora3: 'Atom raqami 56. Laboratoriyada sulfat ionini kislotalarda ham erimaydigan oq cho‘kma bilan aniqlovchi asosiy reagent.',
    izoh: 'SO₄²⁻ ioniga asosiy sifat reaktivi (BaSO₄); tibbiy rentgenografiya va yashil mushakbozlikda qo‘llanadi.',
  },
  {
    z: 74, belgi: 'W', nom: 'Volfram', davr: 6, guruh: 6, guruh8: 'VIB', massa: 183.8, qobiq: [2, 8, 18, 32, 12, 2], toifa: 'O‘tish metalli',
    ishora1: 'Barcha metallar orasida eng yuqori erish haroratiga (3422 °C) ega; karbidi olmosga yaqin qattiqlikdagi kesuvchi asboblar beradi.',
    ishora2: '6-davr, VIB guruh; elektron qobig‘i 2, 8, 18, 32, 12, 2; zichligi oltin bilan deyarli teng (19.3 g/sm³).',
    ishora3: 'Atom raqami 74. An’anaviy cho‘g‘lanma lampochka ichidagi ingichka spiral tola shu metalldan yasaladi.',
    izoh: 'Eng qiyin eruvchi metall (3422 °C); cho‘g‘lanma lampa tolalari va o‘ta qattiq parmalar materiali.',
  },
  {
    z: 76, belgi: 'Os', nom: 'Osmiy', davr: 6, guruh: 8, guruh8: 'VIIIB', massa: 190.2, qobiq: [2, 8, 18, 32, 14, 2], toifa: 'O‘tish metalli',
    ishora1: 'Yer yuzidagi barcha tabiiy moddalar orasida eng yuqori zichlikka (22.59 g/sm³) ega; tetraoksidi o‘tkir hidli va uchuvchan.',
    ishora2: '6-davr, VIIIB guruh; elektron qobig‘i 2, 8, 18, 32, 14, 2; platina oilasiga mansub ko‘kish-kumushrang o‘ta qattiq metall.',
    ishora3: 'Atom raqami 76. Qimmat ruchkalar uchi va o‘ta yeyilishga chidamli mexanizm o‘qlarida ishlatiladi.',
    izoh: 'Eng og‘ir (zich) kimyoviy element; +8 gacha oksidlanish darajasini namoyon eta oladi.',
  },
  {
    z: 78, belgi: 'Pt', nom: 'Platina', davr: 6, guruh: 10, guruh8: 'VIIIB', massa: 195.1, qobiq: [2, 8, 18, 32, 17, 1], toifa: 'O‘tish metalli',
    ishora1: 'Nitrat kislota ishlab chiqarishda ammiakni oksidlash setkalari va saratonga qarshi muhim kimyoterapiya dorilari aynan shu asil metall asosida tayyorlanadi.',
    ishora2: '6-davr, VIIIB guruh; elektron qobig‘i 2, 8, 18, 32, 17, 1; kislotalarga o‘ta barqaror, faqat zar suvida eriydigan oq nodir metall.',
    ishora3: 'Atom raqami 78. Zargarlikda oltindan ham qimmat qadrlanadigan oq asil metall va kuchli sanoat katalizatori.',
    izoh: 'Kimyoviy o‘ta inert asil metall; laboratoriya tigellari, katalizatorlar va tibbiyotda muhim.',
  },
  {
    z: 79, belgi: 'Au', nom: 'Oltin', davr: 6, guruh: 11, guruh8: 'IB', massa: 197.0, qobiq: [2, 8, 18, 32, 18, 1], toifa: 'O‘tish metalli',
    ishora1: 'Eng egiluvchan va cho‘ziluvchan metall: 1 grammidan bir necha kilometr ingichka ip yoki yorug‘lik o‘tkazuvchi yupqa varaq yasash mumkin.',
    ishora2: '6-davr, IB guruh; elektron qobig‘i 2, 8, 18, 32, 18, 1; alohida kislotalarda erimaydi, faqat xlorid va nitrat kislotalar aralashmasi (zar suvi) da eriydi.',
    ishora3: 'Atom raqami 79. Havoda hech qachon zanglamaydigan sariq qimmatbaho metall; zargarlik va mikrochip kontaktlarida ishlatiladi.',
    izoh: 'Sariq asil metall; yuqori kimyoviy barqarorligi va egiluvchanligi bilan noyob.',
  },
  {
    z: 80, belgi: 'Hg', nom: 'Simob', davr: 6, guruh: 12, guruh8: 'IIB', massa: 200.6, qobiq: [2, 8, 18, 32, 18, 2], toifa: 'O‘tish metalli',
    ishora1: 'Xona haroratida suyuq holda bo‘ladigan yagona metall; boshqa ko‘plab metallarni eritib «amalgama» qotishmalari hosil qiladi.',
    ishora2: '6-davr, IIB guruh; elektron qobig‘i 2, 8, 18, 32, 18, 2; −38.8 °C da qotadi, bug‘i juda zaharli.',
    ishora3: 'Atom raqami 80. Eski tibbiy termometrlar va barometrlarda kumushrang suyuq ustun sifatida ishlatilgan.',
    izoh: 'Suyuq metall; bug‘lari kuchli zaharli bo‘lgani uchun zamonaviy termometrlarda raqamli datchiklar bilan almashtirilmoqda.',
  },
  {
    z: 82, belgi: 'Pb', nom: 'Qo‘rg‘oshin', davr: 6, guruh: 14, guruh8: 'IVA', massa: 207.2, qobiq: [2, 8, 18, 32, 18, 4], toifa: 'Metall',
    ishora1: 'Rentgen va gamma nurlanishdan himoyalovchi fartuk hamda devorlar shu og‘ir va yumshoq metalldan tayyorlanadi.',
    ishora2: '6-davr, IVA guruh; elektron qobig‘i 2, 8, 18, 32, 18, 4; +2 va +4 oksidlanish darajali, uran yemirilish zanjirining yakuniy barqaror mahsuloti.',
    ishora3: 'Atom raqami 82. Avtomobil akkumulyatorlari plastinalari va baliqchilarning cho‘ktiruvchi toshchalari shu metalldan yasaladi.',
    izoh: 'Og‘ir, yumshoq, oson eruvchi metall; akkumulyatorlar va radiatsiyadan himoya qilishda ishlatiladi.',
  },
  {
    z: 83, belgi: 'Bi', nom: 'Vismut', davr: 6, guruh: 15, guruh8: 'VA', massa: 209.0, qobiq: [2, 8, 18, 32, 18, 5], toifa: 'Metall',
    ishora1: 'Eritib asta sovitilganda sirti kamalak ranglarida tovlanuvchi zinasimon geometrik kristallar hosil qiladigan diamagnit og‘ir metall.',
    ishora2: '6-davr, VA guruh; elektron qobig‘i 2, 8, 18, 32, 18, 5; qo‘shni og‘ir metallardan farqli o‘laroq deyarli zaharsiz.',
    ishora3: 'Atom raqami 83. Oshqozon yarasi dorilari va yong‘in o‘chirish tizimidagi past haroratda eruvchi qulflarda qo‘llanadi.',
    izoh: 'Kamalaksimon pog‘onali kristallar beruvchi, deyarli zaharsiz eng og‘ir barqarorga yaqin metall.',
  },
  {
    z: 86, belgi: 'Rn', nom: 'Radon', davr: 6, guruh: 18, guruh8: 'VIIIA', massa: 222.0, qobiq: [2, 8, 18, 32, 18, 8], toifa: 'Inert gaz',
    ishora1: 'Yer osti jinslaridagi radiy yemirilishidan hosil bo‘luvchi, podvallarda to‘planib qolishi xavfli bo‘lgan eng og‘ir radioaktiv gaz.',
    ishora2: '6-davr, VIIIA guruh; elektron qobig‘i 2, 8, 18, 32, 18, 8; rangsiz, hidsiz va barcha inert gazlar ichida eng og‘iri.',
    ishora3: 'Atom raqami 86. Havodan 7.5 marta og‘ir bo‘lgan tabiiy radioaktiv inert gaz.',
    izoh: 'Tabiiy radioaktiv inert gaz; binolar yerto‘lalarini shamollatish bu gazdan saqlanish uchun muhim.',
  },

  // === 7-DAVR (3 ta) ===
  {
    z: 88, belgi: 'Ra', nom: 'Radiy', davr: 7, guruh: 2, guruh8: 'IIA', massa: 226.0, qobiq: [2, 8, 18, 32, 18, 8, 2], toifa: 'Ishqoriy-yer metalli',
    ishora1: 'Mariya va Pyer Kyuri uran rudasidan ulkan mehnat bilan ajratib olgan, qorong‘ida o‘z-o‘zidan zangori nur sochuvchi radioaktiv metall.',
    ishora2: '7-davr, IIA guruh; elektron qobig‘i 2, 8, 18, 32, 18, 8, 2; guruhidagi eng og‘ir va kuchli radioaktiv element.',
    ishora3: 'Atom raqami 88. XX asr boshida qorong‘ida yonuvchi soat siferblatlarida ishlatilgan, keyin xavfliligi sababli taqiqlangan.',
    izoh: 'Mariya va Pyer Kyuri tomonidan kashf etilgan radioaktiv ishqoriy-yer metalli.',
  },
  {
    z: 90, belgi: 'Th', nom: 'Toriy', davr: 7, guruh: 3, guruh8: 'IIIB', massa: 232.0, qobiq: [2, 8, 18, 32, 18, 10, 2], toifa: 'Aktinoid',
    ishora1: 'Skandinaviya momaqaldiroq xudosi sharafiga nomlangan; Yer qobig‘ida uranga qaraganda 3–4 marta ko‘proq uchraydigan kelajak yadro yoqilg‘isi.',
    ishora2: '7-davr, aktinoidlar qatori; elektron qobig‘i 2, 8, 18, 32, 18, 10, 2; kuchsiz radioaktiv, oksidi eng yuqori erish haroratiga (~3390 °C) ega.',
    ishora3: 'Atom raqami 90. Gaz fonarlari to‘rchalari va payvandlash elektrodlari tarkibida qo‘llanilgan radioaktiv metall.',
    izoh: 'Tabiatda ko‘p uchraydigan aktinoid; yangi avlod xavfsiz yadro reaktorlari uchun istiqbolli yoqilg‘i.',
  },
  {
    z: 92, belgi: 'U', nom: 'Uran', davr: 7, guruh: 3, guruh8: 'IIIB', massa: 238.0, qobiq: [2, 8, 18, 32, 21, 9, 2], toifa: 'Aktinoid',
    ishora1: '235-izotopi neytron yutganda zanjirli yadro bo‘linish reaksiyasiga kirishib ulkan energiya chiqaradi; sayyora sharafiga nomlangan.',
    ishora2: '7-davr, aktinoidlar qatori; elektron qobig‘i 2, 8, 18, 32, 21, 9, 2; tabiatda uchraydigan eng og‘ir boshlang‘ich element.',
    ishora3: 'Atom raqami 92. Atom elektr stansiyalarining asosiy yadro yoqilg‘isi.',
    izoh: 'Atom energetikasining asosiy elementi; O‘zbekiston bu element zaxiralari bo‘yicha dunyoda yetakchilardan.',
  },
]

export const SIRLI_ELEMENT_MAP = new Map(SIRLI_ELEMENTLAR.map((el) => [el.z, el]))
export const SIRLI_ELEMENT_SONI = SIRLI_ELEMENTLAR.length // 60
export const SIRLI_ELEMENT_Z_TOPLAM = new Set(SIRLI_ELEMENTLAR.map((el) => el.z))

export const SIRLI_KLIENT_KATALOG = SIRLI_ELEMENTLAR.map((el) => ({
  z: el.z,
  belgi: el.belgi,
  nom: el.nom,
  davr: el.davr,
  guruh: el.guruh,
}))

export const SIRLI_MAX_TOKEN_YOSH_MS = 2 * 60 * 60 * 1000 // 2 soat

function maxfiyKalitOl() {
  return (
    process.env.NEXTAUTH_SECRET ||
    process.env.ILOVA_AUTH_SECRET ||
    process.env.AUTH_SECRET ||
    'jda-kimyo-sirli-dev-kalit'
  )
}

function aesKalitOl() {
  return crypto.createHash('sha256').update(`jda-sirli-aes-v3:${maxfiyKalitOl()}`).digest()
}

function aralashtir(arr) {
  const copy = arr.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1)
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function sirliTokenYarat({
  userId,
  z,
  opts,
  ishoraSoni = 1,
  boshlanganAt = Date.now(),
  rid = crypto.randomBytes(8).toString('base64url'),
}) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKalitOl(), iv)
  const plaintext = JSON.stringify({
    u: String(userId),
    z: Number(z),
    o: opts.map(Number),
    s: Number(ishoraSoni),
    t: Number(boshlanganAt),
    r: String(rid),
  })
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `v3.${iv.toString('base64url')}.${encrypted.toString('base64url')}.${tag.toString('base64url')}`
}

export function sirliTokenTekshir(token, userId, hozir = Date.now()) {
  if (typeof token !== 'string' || !token.startsWith('v3.')) {
    return { ok: false, xato: 'Savol tokeni yaroqsiz' }
  }
  const parts = token.split('.')
  if (parts.length !== 4 || !parts[1] || !parts[2] || !parts[3]) {
    return { ok: false, xato: 'Savol tokeni noto‘g‘ri' }
  }
  let data
  try {
    const iv = Buffer.from(parts[1], 'base64url')
    const encrypted = Buffer.from(parts[2], 'base64url')
    const tag = Buffer.from(parts[3], 'base64url')
    if (iv.length !== 12 || tag.length !== 16) {
      return { ok: false, xato: 'Savol imzosi noto‘g‘ri' }
    }
    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKalitOl(), iv)
    decipher.setAuthTag(tag)
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8')
    data = JSON.parse(decrypted)
  } catch {
    return { ok: false, xato: 'Savol imzosi noto‘g‘ri' }
  }
  if (String(data?.u || '') !== String(userId)) {
    return { ok: false, xato: 'Savol boshqa foydalanuvchiga tegishli' }
  }
  const z = Number(data?.z)
  if (!SIRLI_ELEMENT_MAP.has(z)) {
    return { ok: false, xato: 'Element topilmadi' }
  }
  const opts = Array.isArray(data?.o) ? data.o.map(Number) : []
  if (opts.length !== 4 || !opts.includes(z) || !opts.every((x) => SIRLI_ELEMENT_MAP.has(x))) {
    return { ok: false, xato: 'Variantlar buzilgan' }
  }
  const ishoraSoni = Number(data?.s)
  if (![1, 2, 3].includes(ishoraSoni)) {
    return { ok: false, xato: 'Ishora bosqichi noto‘g‘ri' }
  }
  const boshlanganAt = Number(data?.t)
  if (!Number.isFinite(boshlanganAt) || boshlanganAt <= 0 || hozir - boshlanganAt > SIRLI_MAX_TOKEN_YOSH_MS) {
    return { ok: false, xato: 'Savol muddati tugagan, yangisini oching' }
  }
  const rid = typeof data?.r === 'string' && data.r ? data.r : ''
  return { ok: true, z, opts, ishoraSoni, boshlanganAt, rid }
}

/**
 * Navbatdagi sirli element va 4 ta chalg'ituvchi variantni tanlaydi.
 * Avval ochilmagan va joriy raundda hali tushmagan elementlarga ustuvorlik beradi.
 */
export function sirliSavolTanla({ ochilganSet = new Set(), oldingiZlar = [], faqatZlar = [] }) {
  const oldSet = new Set(oldingiZlar.map(Number).filter((x) => SIRLI_ELEMENT_MAP.has(x)))
  let hovuz = []

  if (Array.isArray(faqatZlar) && faqatZlar.length) {
    const valid = faqatZlar.map(Number).filter((x) => SIRLI_ELEMENT_MAP.has(x))
    hovuz = valid.filter((x) => !oldSet.has(x))
    if (!hovuz.length) hovuz = valid
  }

  if (!hovuz.length) {
    const ochilmagan = SIRLI_ELEMENTLAR.map((e) => e.z).filter((z) => !ochilganSet.has(z) && !oldSet.has(z))
    if (ochilmagan.length) {
      hovuz = ochilmagan
    } else {
      const yangi = SIRLI_ELEMENTLAR.map((e) => e.z).filter((z) => !oldSet.has(z))
      hovuz = yangi.length ? yangi : SIRLI_ELEMENTLAR.map((e) => e.z)
    }
  }

  const targetZ = hovuz[crypto.randomInt(0, hovuz.length)]
  const target = SIRLI_ELEMENT_MAP.get(targetZ)

  // Chalg'ituvchi variantlar: bir xil toifa / davr / guruhdan aqlli tanlash
  const boshqalar = aralashtir(SIRLI_ELEMENTLAR.filter((e) => e.z !== targetZ))
  const yaqin = boshqalar.filter(
    (e) => e.toifa === target.toifa || e.davr === target.davr || e.guruh === target.guruh,
  )
  const qolgan = boshqalar.filter((e) => !yaqin.includes(e))
  const distraktorlar = yaqin.concat(qolgan).slice(0, 3).map((e) => e.z)
  const opts = aralashtir([targetZ, ...distraktorlar])

  return { target, opts }
}

export function sirliIshoralarOl(el, ishoraSoni = 1) {
  const s = Math.max(1, Math.min(3, Number(ishoraSoni) || 1))
  const list = [el.ishora1]
  if (s >= 2) list.push(el.ishora2)
  if (s >= 3) list.push(el.ishora3)
  return list
}

export function sirliPasportFormatla(el) {
  return {
    z: el.z,
    belgi: el.belgi,
    nom: el.nom,
    davr: el.davr,
    guruh: el.guruh,
    guruh8: el.guruh8,
    massa: el.massa,
    qobiq: el.qobiq,
    toifa: el.toifa,
    izoh: el.izoh,
  }
}

export function sirliOchilganlarAjrat(jurnalQatorlar = []) {
  const toplami = new Set()
  for (const row of jurnalQatorlar) {
    let z = NaN
    if (row?.meta && typeof row.meta === 'object' && row.meta.kalit !== undefined) {
      z = Number(row.meta.kalit)
    }
    if (!Number.isInteger(z) && typeof row?.noyobKalit === 'string') {
      const m = row.noyobKalit.match(/:sirli-element:(\d+)$/)
      if (m) z = Number(m[1])
    }
    if (SIRLI_ELEMENT_MAP.has(z)) {
      toplami.add(z)
    }
  }
  return [...toplami].sort((a, b) => a - b)
}
