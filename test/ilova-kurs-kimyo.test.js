// test/ilova-kurs-kimyo.test.js
// Haqiqiy runtime testlar: Kimyo ilmiy aniqligi (K-09..K-12, K8, J1..J4, P4)
import { register } from 'node:module'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'

register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { kalitSolishtir, kalitdanSonVaBirlik, bittaMasalaniBahola } = await import('@/lib/ilova-masala-v1')
const { kimyoMatnniLatexga } = await import('@/lib/kimyo-matn-format')
const { molyarMassaHisobla, xavfsizIlmiyHisobla } = await import('@/lib/kimyo-vosita-baza')

describe('Batch 1B — Kimyo baholash va formula formatlash (Red -> Green)', () => {
  test('K-09 / K8: Element harf registri (CO != Co, NO != No, HF != Hf, CS2 != Cs2) saqlanadi', () => {
    assert.equal(kalitSolishtir('CO', { togriKalit: 'Co' }).mos, false)
    assert.equal(kalitSolishtir('NO', { togriKalit: 'No' }).mos, false)
    assert.equal(kalitSolishtir('HF', { togriKalit: 'Hf' }).mos, false)
    assert.equal(kalitSolishtir('CS2', { togriKalit: 'Cs2' }).mos, false)
    assert.equal(kalitSolishtir('Fe3O4', { togriKalit: 'Fe₃O₄' }).mos, true)
    assert.equal(kalitSolishtir('H2SO4', { togriKalit: '\\ce{H2SO4}' }).mos, true)
  })

  test('K-09: Ion zaryadlari, superoksid vs oksid, brutto va elektron konfiguratsiyalar', () => {
    // Superoksid O_2^- va oksid O^{2-} hech qachon teng emas!
    assert.equal(kalitSolishtir('O2-', { togriKalit: 'O^2-' }).mos, false)
    assert.equal(kalitSolishtir('O_2^-', { togriKalit: 'O^{2-}' }).mos, false)
    assert.equal(kalitSolishtir('O₂⁻', { togriKalit: 'O²⁻' }).mos, false)

    // O'zbekiston (+3) va IUPAC (3+) ion yozuvlari teng
    assert.equal(kalitSolishtir('Fe^{+3}', { togriKalit: 'Fe^{3+}' }).mos, true)
    assert.equal(kalitSolishtir('SO4^{-2}', { togriKalit: 'SO_4^{2-}' }).mos, true)
    assert.equal(kalitSolishtir('Cu^{1+}', { togriKalit: 'Cu^+' }).mos, true)

    // Brutto va konfiguratsiyalar
    assert.equal(kalitSolishtir('CH3COOH', { togriKalit: 'C2H4O2' }).mos, true)
    assert.equal(kalitSolishtir('3d10 4s1', { togriKalit: '4s1 3d10' }).mos, true)
    assert.equal(kalitSolishtir('[Ne] 3s2 3p4', { togriKalit: '1s2 2s2 2p6 3s2 3p4' }).mos, true)
  })

  test('K-10 / J2 / J3: Modda nomi, kirill birliklar, SI konversiya va majburiy birlik', () => {
    // Moddasi boshqa javoblar otmasligi shart
    assert.equal(kalitSolishtir('56 g Cu', { togriKalit: '56 g Fe' }).mos, false)
    assert.equal(kalitSolishtir('2', { togriKalit: '2H2O' }).mos, false)
    assert.equal(kalitSolishtir('11.2', { togriKalit: '11.2 L' }).mos, false)

    // Kirill va turli birlik konversiyalari
    assert.equal(kalitSolishtir('5 г', { togriKalit: '5 g' }).mos, true)
    assert.equal(kalitSolishtir('11.2 л', { togriKalit: '11.2 L' }).mos, true)
    assert.equal(kalitSolishtir('25%', { togriKalit: '25%' }).mos, true)
    assert.equal(kalitSolishtir('250 mg', { togriKalit: '0.25 g' }).mos, true)
    assert.equal(kalitSolishtir('2 mmol', { togriKalit: '0.002 mol' }).mos, true)
    assert.equal(kalitSolishtir('500 millilitr', { togriKalit: '0.5 l' }).mos, true)
    assert.equal(kalitSolishtir('2 M', { togriKalit: '2 mol/l' }).mos, true)
    assert.equal(kalitSolishtir('27 °C', { togriKalit: '300.15 K' }).mos, true)
    assert.equal(kalitSolishtir('1 atm', { togriKalit: '101.325 kPa' }).mos, true)
  })

  test('K-11 / J1 / J4 / P4: Superscript, 0% aniqlik, IUPAC, nisbat va mantiqTogri', () => {
    assert.equal(kalitSolishtir('3,01·10²²', { togriKalit: '3.01*10^22' }).mos, true)
    assert.equal(kalitSolishtir('6,02·10²³', { togriKalit: '6.02e+23' }).mos, true)
    // "2 * 105" !== 200000
    assert.equal(kalitdanSonVaBirlik('2 * 105').son === 200000, false)
    // 0% tolerance ishlaydi
    assert.equal(kalitSolishtir('98', { togriKalit: '100', ruxsatXatoFoiz: 0 }).mos, false)
    assert.equal(kalitSolishtir('100', { togriKalit: '100', ruxsatXatoFoiz: 0 }).mos, true)
    // IUPAC nom & tenglama son deb buzilmaydi
    assert.equal(kalitSolishtir('2, 2', { togriKalit: '2H2 + O2 = 2H2O' }).mos, false)
    assert.equal(kalitSolishtir('4,4,5', { togriKalit: '4, 4, 5' }).mos, true)
    // Kengaytirilgan ko'p sonli yorliqlar almashsa xato
    assert.equal(kalitSolishtir('16 elektron, 32 orbital', { togriKalit: '16 orbital, 32 elektron' }).mos, false)
    // Qisqargan nisbatlar (P4)
    assert.equal(kalitSolishtir('6:8', { togriKalit: '3:4' }).mos, true)

    // mantiqTogri: false bolganda YASHIL berilmaydi!
    const xatoMantiq = bittaMasalaniBahola(
      {
        yozilganRaqam: 1,
        mosRaqam: 1,
        hisobKalit: '11.2 L',
        yakuniyKalit: '11.2 L',
        yechimBor: true,
        yechimQadamlari: 'n(O2) = 16 / 32 = 0.5 mol; V = 0.5 * 22.4 = 11.2 L',
        mantiqTogri: false,
        maydaXato: 'Reaksiya tenglashtirilmagan',
      },
      { raqam: 1, togriKalit: '11.2 L', usulRaqami: 1 },
    )
    assert.notEqual(xatoMantiq.rang, 'toliq_togri')

    // "x = 5" kabi sayoz yozuv YASHIL bo'lmaydi (J4)
    const sayoz = bittaMasalaniBahola(
      {
        yozilganRaqam: 1,
        mosRaqam: 1,
        hisobKalit: '5 g',
        yakuniyKalit: '5 g',
        yechimBor: true,
        yechimQadamlari: 'x = 5',
        mantiqTogri: true,
      },
      { raqam: 1, togriKalit: '5 g', usulRaqami: 1 },
    )
    assert.notEqual(sayoz.rang, 'toliq_togri')
  })

  test('K-12: kimyoMatnniLatexga ionlar, qaytuvchi reaksiyalar, izotoplar va alkenlarni to‘g‘ri formatlaydi', () => {
    const ion = kimyoMatnniLatexga('Fe2+ va SO4^2- ionlari')
    assert.ok(ion.includes('\\ce{Fe^{2+}}'), `Fe2+ aniq \\ce{Fe^{2+}} bolishi shart: ${ion}`)
    assert.ok(ion.includes('SO4^{2-}') || ion.includes('SO_4^{2-}'), `Anion formatlanmadi: ${ion}`)

    // K-12: Exact \ce{Ca(OH)2}, \ce{MnO4^{2-}}, CuSO4·5H2O va o'lchov birliklari
    const nh4 = kimyoMatnniLatexga('NH4+ va NO3- va MnO4- va MnO42- va Ca(OH)2 va CuSO4·5H2O')
    assert.ok(!nh4.includes('NH^{4+}'), `NH4+ notogri zaryadga aylandi: ${nh4}`)
    assert.ok(!nh4.includes('NO^{3-}'), `NO3- notogri zaryadga aylandi: ${nh4}`)
    assert.ok(!nh4.includes('MnO^{4-}'), `MnO4- notogri zaryadga aylandi: ${nh4}`)
    assert.ok(nh4.includes('\\ce{Ca(OH)2}'), `Ca(OH)2 aniq \\ce{Ca(OH)2} bo'lishi shart: ${nh4}`)
    assert.ok(nh4.includes('MnO4^{2-}'), `MnO4^2- permanganatga to'g'ri formatlanishi shart: ${nh4}`)
    assert.ok(nh4.includes('\\ce{CuSO4·5H2O}'), `Kristallogidrat \\ce{CuSO4·5H2O} bo'lishi shart: ${nh4}`)

    const izotopEmas = kimyoMatnniLatexga('Hajm 10L, bosim 100Pa, harorat 300K, 4Na + O2')
    assert.ok(!izotopEmas.includes('^{10}'), `10L izotopga aylanmasligi shart: ${izotopEmas}`)
    assert.ok(!izotopEmas.includes('^{100}'), `100Pa izotopga aylanmasligi shart: ${izotopEmas}`)
    assert.ok(!izotopEmas.includes('^{300}'), `300K izotopga aylanmasligi shart: ${izotopEmas}`)
    assert.ok(!izotopEmas.includes('^{4}Na'), `4Na koeffitsienti izotopga aylanmasligi shart: ${izotopEmas}`)

    // K-09 / K-10: Test harflari case-insensitive, Bor 'b' vs 'B' teng EMAS, Unicode kub birliklar va hisob/ilmiy xatolar
    assert.equal(kalitSolishtir('b', { togriKalit: 'B' }).mos, true)
    assert.equal(kalitSolishtir('c', { togriKalit: 'C' }).mos, true)
    assert.equal(kalitSolishtir('b', { togriKalit: 'B', savolSharti: 'Bor elementini belgilang' }).mos, false)
    assert.equal(kalitSolishtir('2H2 + O2 = 2H2O', { togriKalit: '2H2 + O2 = 2H2O' }).mos, true)
    assert.equal(kalitSolishtir('1.5 г/см³', { togriKalit: '1.5 g/ml' }).mos, true)
    assert.equal(kalitSolishtir('5 дм³', { togriKalit: '5 L' }).mos, true)
    assert.equal(kalitSolishtir('1 m³', { togriKalit: '1000 L' }).mos, true)
    assert.equal(kalitSolishtir('1000 кг/м³', { togriKalit: '1 g/ml' }).mos, true)
    assert.equal(kalitSolishtir('2·105', { togriKalit: '2' }).mos, false)
    assert.equal(kalitSolishtir('2-1', { togriKalit: '2' }).mos, false)

    // K-10: hisobKalit xato bo'lsa 1-harfli yakuniyKalit bilan o'tib ketmasligi shart
    const hisobXato = bittaMasalaniBahola(
      {
        yozilganRaqam: 1,
        mosRaqam: 1,
        hisobKalit: '99 g',
        yakuniyKalit: 'A',
        yechimBor: true,
        yechimQadamlari: 'm = 99 g; javob A',
        mantiqTogri: true,
      },
      { raqam: 1, togriKalit: 'A', usulRaqami: 1 },
    )
    assert.notEqual(hisobXato.rang, 'toliq_togri', 'hisobKalit xato bolsa yakuniyKalit=A bilan YASHIL bolmasligi shart')

    // Molyar massa va ilmiy kalkulyator (K-11 / D-04)
    const ca3 = molyarMassaHisobla('Ca3(PO4)2')
    assert.equal(ca3.ok, true)
    assert.equal(Math.round(ca3.mrMaktab), 310)
    assert.equal(xavfsizIlmiyHisobla('2*(3+4)'), '14')

    const alken = kimyoMatnniLatexga('Eten formulasi CH2=CH2 va etin CH≡CH')
    assert.ok(!alken.includes('\\frac'), `Alken kasrga aylanib ketmasligi shart: ${alken}`)
    assert.ok(alken.includes('\\ce{CH2=CH2}'), `CH2=CH2 \\ce{} ichida bolishi shart: ${alken}`)

    const qaytuvchi = kimyoMatnniLatexga('N2 + 3H2 <=> 2NH3')
    assert.ok(qaytuvchi.includes('\\ce{') && qaytuvchi.includes('<=>'), `Qaytuvchi reaksiya formatlanmadi: ${qaytuvchi}`)

    const temp = kimyoMatnniLatexga('Harorat 27 °C, bosim 101.3 kPa, pH = 7')
    assert.ok(temp.includes('27 °C') && temp.includes('101.3 kPa') && temp.includes('pH = 7'), `Birliklar asl holda saqlanishi shart: ${temp}`)
  })

  test('V4-J5..J8: reaksiya ionlari, variant harflari, qoldiq operatorlar, kalkulyator, izomer va kirill birliklar', () => {
    // V4-J5: Reaksiya ichidagi zaryadlar mhchem ga va A+/B- tegilmasligi
    const redoks = kimyoMatnniLatexga('2Fe3+ + 2I- -> 2Fe2+ + I2')
    assert.ok(redoks.includes('2Fe^{3+}') && redoks.includes('2Fe^{2+}'), `Reaksiya zaryadlari buzilgan: ${redoks}`)
    assert.ok(!redoks.includes('2Fe3+') && !redoks.includes('2Fe2+'), `Eski zaryad qolmasligi shart: ${redoks}`)

    const variantlar = kimyoMatnniLatexga('Variantlar: A+ va B- emas, Fe2+ hamda 14C va 235U')
    assert.ok(!variantlar.includes('\\ce{A') && !variantlar.includes('\\ce{B'), `A+/B- formatlanmasligi shart: ${variantlar}`)
    assert.ok(variantlar.includes('\\ce{^{14}C}') && variantlar.includes('\\ce{^{235}U}'), `Haqiqiy izotoplar formatlanishi shart: ${variantlar}`)

    // V4-J6: Oxiri tugallanmagan nisbat/kasr/daraja soxta tenglik bermaydi
    assert.equal(kalitSolishtir('1:2:999', { togriKalit: '1:2' }).mos, false)
    assert.equal(kalitSolishtir('1/2 + 3', { togriKalit: '0.5' }).mos, false)
    assert.equal(kalitSolishtir('2*10^2 + 5', { togriKalit: '200' }).mos, false)

    // V4-J7: Unar minus ustuvorligi (-2^2 = -4) va yopilmagan qavslar
    assert.equal(xavfsizIlmiyHisobla('-2^2'), '-4')
    assert.equal(xavfsizIlmiyHisobla('(-2)^2'), '4')
    assert.equal(xavfsizIlmiyHisobla('-10^-2'), '-0.01')
    assert.equal(molyarMassaHisobla('Ca(OH').ok, false)
    assert.equal(molyarMassaHisobla('H2O)2').ok, false)
    assert.equal(molyarMassaHisobla('Ca()2').ok, false)
    assert.equal(kalitSolishtir('Fe(OH', { togriKalit: 'FeOH' }).mos, false)

    // V4-J8 & V5-1/2: Organik qisqa formulalar, izomerlar, stexiometriya, birlik orti arifmetika, prefix zaryad, kvadrat qavs va kirill birliklar
    assert.equal(kalitSolishtir('CH3-CH2-OH', { togriKalit: 'C2H5OH' }).mos, true)
    assert.equal(kalitSolishtir('CH3-COOH', { togriKalit: 'CH3COOH' }).mos, true)
    assert.equal(kalitSolishtir('C2H5-OH', { togriKalit: 'C2H5OH' }).mos, true)
    assert.equal(kalitSolishtir('CH3-CHO', { togriKalit: 'CH3CHO' }).mos, true)
    assert.equal(kalitSolishtir('CH3-CH2-NH2', { togriKalit: 'C2H5NH2' }).mos, true)
    assert.equal(kalitSolishtir('1/2 g + 3', { togriKalit: '0.5 g' }).mos, false)
    assert.equal(kalitSolishtir('2*10^2 g + 5', { togriKalit: '200 g' }).mos, false)
    assert.equal(kalitSolishtir('CH3-CH(CH3)-CH2-OH', { togriKalit: 'CH3-CH2-CH2-CH2-OH' }).mos, false)
    assert.equal(kalitSolishtir('2H2O', { togriKalit: 'H4O2' }).mos, false)
    assert.equal(kalitSolishtir('Fe+3', { togriKalit: 'Fe^{3+}' }).mos, true)
    assert.equal(kalitSolishtir('O-2', { togriKalit: 'O^{2-}' }).mos, true)
    assert.equal(kalitSolishtir('K4[Fe(CN)6]', { togriKalit: 'K_4[Fe(CN)_6]' }).mos, true)
    assert.equal(kalitSolishtir('27 °С', { togriKalit: '27 °C' }).mos, true)
    assert.equal(kalitSolishtir('300 К', { togriKalit: '300 K' }).mos, true)
    assert.equal(kalitSolishtir('1 атм', { togriKalit: '1 atm' }).mos, true)
    assert.equal(kalitSolishtir('100 па', { togriKalit: '100 Pa' }).mos, true)
  })

  test('V6-Formula-Audit: ekvivalent tenglamalar, koeffitsiyentli reaksiyalar, zanjirlar, en-dash organik, gomologik, kompleks, elektron konfig va gidratlar', () => {
    // 1. Ekvivalent va foizli matematik formulalar ma'nosi buzilmaydi
    assert.equal(kimyoMatnniLatexga('E(asos) = Mr / n(OH)'), '$E(\\text{asos}) = \\frac{Mr}{n(\\ce{OH})}$')
    assert.equal(kimyoMatnniLatexga('E(oksid) = Mr / (V · n)'), '$E(\\text{oksid}) = \\frac{Mr}{V  \\cdot  n}$')
    assert.equal(kimyoMatnniLatexga('E(oksid) = (V · n) / Mr'), '$E(\\text{oksid}) = \\frac{V  \\cdot  n}{Mr}$')
    assert.equal(kimyoMatnniLatexga('m(A) / E(B) = m(B) / E(A)'), '$\\frac{m(A)}{E(B)} = \\frac{m(B)}{E(A)}$')
    const cFoiz = kimyoMatnniLatexga('C% = [A / (A + B)] · 100%')
    assert.ok(cFoiz.startsWith('$') && cFoiz.endsWith('$') && cFoiz.includes('\\frac{A}{A + B}') && cFoiz.includes('100\\%'), cFoiz)

    // 2. Koeffitsiyentli parchalanish reaksiyalari va ko'p bosqichli zanjirlar
    assert.equal(kimyoMatnniLatexga('2KClO3 = 2KCl + 3O2'), '$\\ce{2KClO3 = 2KCl + 3O2}$')
    assert.equal(kimyoMatnniLatexga('2HgO = 2Hg + O2'), '$\\ce{2HgO = 2Hg + O2}$')
    assert.equal(kimyoMatnniLatexga('Zn + 2NaOH = Na2ZnO2 + H2↑'), '$\\ce{Zn + 2NaOH = Na2ZnO2 + H2 ^}$')
    assert.equal(
      kimyoMatnniLatexga('P → P2O5 → H3PO4 → Na3PO4 → Ca3(PO4)2'),
      '$\\ce{P -> P2O5 -> H3PO4 -> Na3PO4 -> Ca3(PO4)2}$',
    )

    // 3. En-dash organik, gomologik qator va polimerlar
    assert.equal(kimyoMatnniLatexga('CH2=CH–CH3'), '$\\ce{CH2=CH-CH3}$')
    assert.equal(kimyoMatnniLatexga('C6H5–CH=CH2'), '$\\ce{C6H5-CH=CH2}$')
    assert.equal(kimyoMatnniLatexga('CnH2n+2'), '$\\text{C}_{n}\\text{H}_{2n+2}$')
    assert.equal(kimyoMatnniLatexga('(C6H10O5)n'), '$\\ce{(C6H10O5)_n}$')
    assert.equal(kimyoMatnniLatexga('M(OH)n'), '$\\ce{M(OH)_n}$')

    // 4. Kompleks tuzlar, elektron konfiguratsiya, gibridlanish, gidratlar, gaz/cho'kma, qo'shimchalar
    assert.equal(kimyoMatnniLatexga('K3[Fe(CN)6] va K4[Fe(CN)6]'), '$\\ce{K3[Fe(CN)6]}$ va $\\ce{K4[Fe(CN)6]}$')
    assert.equal(kimyoMatnniLatexga('[Ag(NH3)2]OH'), '$\\ce{[Ag(NH3)2]OH}$')
    assert.equal(kimyoMatnniLatexga('1s2 2s2 2p6 3s2 3p2'), '$1s^{2}\\,2s^{2}\\,2p^{6}\\,3s^{2}\\,3p^{2}$')
    assert.equal(kimyoMatnniLatexga('3d5 4s1'), '$3d^{5}\\,4s^{1}$')
    assert.equal(kimyoMatnniLatexga('sp2 va sp3'), '$sp^{2}$ va $sp^{3}$')
    assert.equal(kimyoMatnniLatexga('CaHPO4 · 2H2O'), '$\\ce{CaHPO4·2H2O}$')
    assert.equal(kimyoMatnniLatexga('K2SO4·Al2(SO4)3'), '$\\ce{K2SO4·Al2(SO4)3}$')
    assert.equal(kimyoMatnniLatexga('Cl2↑ va H2SiO3↓'), '$\\ce{Cl2 ^}$ va $\\ce{H2SiO3 v}$')
    assert.equal(kimyoMatnniLatexga('500 g KNO3ning eritmasi'), '500 g $\\ce{KNO3}$ning eritmasi')

    // 5. 35 670 Neon DB qayta audit topilmalari (darajali tenglama, Unicode zaryadli reaksiya, allotropiya, mol^-1, D_H2, [Ne] 3s¹, Hδ⁺, ₈O, CH₄)
    assert.equal(kimyoMatnniLatexga('N = n^2'), '$N = n^{2}$')
    assert.equal(kimyoMatnniLatexga('N = 2n^2'), '$N = 2n^{2}$')
    assert.equal(kimyoMatnniLatexga('N = 2·n²'), '$N = 2 \\cdot n^{2}$')
    assert.equal(
      kimyoMatnniLatexga('Na → Na⁺, Mg → Mg²⁺, Cl → Cl⁻, O → O²⁻'),
      '$\\ce{Na -> Na^{+}}$, $\\ce{Mg -> Mg^{2+}}$, $\\ce{Cl -> Cl^{-}}$, $\\ce{O -> O^{2-}}$',
    )
    assert.equal(
      kimyoMatnniLatexga('3O2 = 2O3 − 289 kJ'),
      '$\\ce{3O2 = 2O3}$ − 289 kJ',
    )
    assert.equal(kimyoMatnniLatexga('6,02 · 10^23 mol^-1'), '$6{,}02 \\cdot 10^{23}\\,\\text{mol}^{-1}$')
    assert.equal(kimyoMatnniLatexga('1,66·10^-27 kg'), '$1{,}66 \\cdot 10^{-27}$ kg')
    assert.equal(kimyoMatnniLatexga('zichligi (D_H2) nechaga teng?'), 'zichligi ($D_{\\ce{H2}}$) nechaga teng?')
    assert.equal(kimyoMatnniLatexga('[Ne] 3s¹'), '$[\\text{Ne}]\\,3s^{1}$')
    assert.equal(kimyoMatnniLatexga('[Ne] 3s² 3p⁵'), '$[\\text{Ne}]\\,3s^{2}\\,3p^{5}$')
    assert.equal(kimyoMatnniLatexga('1s² 2s² 2p⁶'), '$1s^{2}\\,2s^{2}\\,2p^{6}$')
    assert.equal(kimyoMatnniLatexga('2p³ holatida'), '$2p^{3}$ holatida')
    assert.equal(kimyoMatnniLatexga('[He], [Ne] va [Ar]'), '[He], [Ne] va [Ar]')
    assert.equal(kimyoMatnniLatexga('(Hδ⁺, Clδ⁻)'), '($\\ce{H^{\\delta+}}$, $\\ce{Cl^{\\delta-}}$)')
    assert.equal(kimyoMatnniLatexga('(₈O) va (₁₇Cl)'), '($\\ce{_{8}O}$) va ($\\ce{_{17}Cl}$)')
    assert.equal(kimyoMatnniLatexga('CH₄, CO₂ va H₂SO₄'), '$\\ce{CH4}$, $\\ce{CO2}$ va $\\ce{H2SO4}$')
  })
})
