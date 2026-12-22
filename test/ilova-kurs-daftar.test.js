import assert from 'node:assert/strict'
import { test } from 'node:test'
import { daftarRasmlariniTekshir, koChirishPromptiniTuz } from '../lib/ilova-masala-v1.js'

test('Ko‘chirishda savol sharti va javob oshkor qilinmaydi', () => {
  const p = koChirishPromptiniTuz([{ raqam: 7, shartMatn: 'Yadro zaryadi +29', togriKalit: 'mis' }])
  assert.ok(!p.includes('Yadro zaryadi') && !p.includes('+29') && !p.includes('#7:'))
})

test('Daftarda bo‘sh satr, qisqa sabab, zid yozuv va sahifa manbasi', async t => {
  const old = process.env.ANTHROPIC_API_KEY
  const flag = process.env.DEEPSEEK_FALLBACK
  process.env.ANTHROPIC_API_KEY = 'test'
  process.env.DEEPSEEK_FALLBACK = 'false'
  t.after(() => {
    if (old === undefined) delete process.env.ANTHROPIC_API_KEY
    else process.env.ANTHROPIC_API_KEY = old
    if (flag === undefined) delete process.env.DEEPSEEK_FALLBACK
    else process.env.DEEPSEEK_FALLBACK = flag
  })
  const item = (n, yozuv, hisobKalit) => ({
    yozilganRaqam:n, yozuv, hisobKalit, yechimBor:true, mantiqTogri:true
  })
  const masalalar = [item(7,'—','Cu'),item(10,'','F'),item(3,'39-19=20','20'),
    item(29,'X va Y protonlar soni bir xil','X va Y'),item(30,'4','2')]
  t.mock.method(globalThis,'fetch',async () => Response.json({content:[{type:'text',text:JSON.stringify({masalalar})}]}))
  const run = () => daftarRasmlariniTekshir({ rasmlar:[{buffer:Buffer.from('image')}],
    savollar:[7,10,3,29,30].map((raqam,i)=>({raqam,togriKalit:['Cu','F','20','X va Y','2'][i]})),
    afzalProvayder:'anthropic',qatIyProvayder:true })
  const r=await run()
  assert.equal(r.ok,true)
  assert.deepEqual(r.uringanRaqamlar,[3,29])
  assert.equal(r.providerMeta.masalaBetlari[29],1)
  assert.equal(r.jami.yashilSoni,2)
  masalalar.push(item(3,'39-19=21','21'))
  assert.equal((await run()).xatoTuri,'raqam_zid')
  const savollar = [
    { raqam:1, togriKalit:'12' },
    { raqam:2, togriKalit:'X va Y' },
    { raqam:3, togriKalit:'mis', muqobilKalitlar:['Cu'] },
    { raqam:4, togriKalit:'82' },
    { raqam:5, togriKalit:'2' },
    { raqam:6, togriKalit:'temir', muqobilKalitlar:['Fe'] },
  ]
  masalalar.splice(0,masalalar.length, item(1,'24-12=12','24-12=12'), item(2,'X va Y protonlar soni bir xil','protonlar soni bir xil'),
    {...item(3,'Yadro +29 Cu','Cu'),yechimBor:false}, item(4,'26+26+4=56','56'),
    {...item(5,'Ar Z=18 Ca Z=20 J: 4','4'),yechimBor:false}, item(6,'p=7 N','N'))
  const yigindi = await daftarRasmlariniTekshir({ rasmlar:[{buffer:Buffer.from('image')}],
    savollar, afzalProvayder:'anthropic', qatIyProvayder:true })
  assert.equal(yigindi.jami.yashilSoni,3)
  assert.equal(yigindi.natijalar[4].oqilganKalit,'4')
  for(const x of yigindi.natijalar.slice(3)) assert.notEqual(x.rang,'toliq_togri')
  savollar.push({ raqam:7, togriKalit:'12, 12, 12', shartMatn:'proton, neytron, elektron' })
  masalalar.push(item(7, 'n=24-12=12 p=12 e=12 12, 12, 12', '12, 12, 12'))
  const uchlik = await daftarRasmlariniTekshir({ rasmlar:[{buffer:Buffer.from('image')}],
    savollar, afzalProvayder:'anthropic', qatIyProvayder:true })
  assert.equal(uchlik.natijalar.at(-1).oqilganKalit, '12, 12, 12')
  masalalar.push(item(1,'-',null))
  assert.equal((await daftarRasmlariniTekshir({ rasmlar:[{buffer:Buffer.from('image')}],
    savollar, afzalProvayder:'anthropic', qatIyProvayder:true })).xatoTuri,'raqam_zid')
})

test('Atomlar — raqamga bog‘lanmagan tekshiruv va o‘qishdagi ziddiyatlar', async t => {
  const old = new Map(['ANTHROPIC_API_KEY','DEEPSEEK_FALLBACK'].map(k=>[k,process.env[k]]))
  t.after(() => { for(const [k,v] of old) { if(v === undefined) delete process.env[k]; else process.env[k] = v } })
  process.env.ANTHROPIC_API_KEY = 'mock'
  process.env.DEEPSEEK_FALLBACK = 'false'
  const cases = [
    ['Kaliy tartib raqami 19, massa soni 39. Neytronlar soni nechta?', '20', 'n=39-19=20', '20', 'toliq_togri'],
    ['Yadro zaryadi +29 bo‘lgan element?', 'mis', 'yadro +29 Cu', null, 'toliq_togri', ['Cu']],
    ['2-davr, VI A guruhdagi element atomida nechta elektron bor?', '8', 'O e=Z e=8', '8', 'toliq_togri'],
    ['Massa soni 24, protonlar va neytronlar soni teng. Element?', 'magniy', 'A-24 p=n M-12', '12', 'yechim_togri_kalit_xato', ['Mg']],
    ['Massa soni 56, neytronlar protonlardan 4 taga ko‘p. Element?', 'temir', 'p+(p+4)=56 2p=14 p=7 N', 'N', 'xato_yechilgan',['Fe']],
    ['Massa soni 32, elektronlar soni massa sonining yarmiga teng. Element?', 'oltingugurt','A=32 e=16 S','S','toliq_togri',['S']],
    ['Protonlar va elektronlar yig‘indisi 22, neytronlar 12 ta. Massa soni?', '23', 'p+e=22 n=12 A=(22+12) 11+12=23','23','toliq_togri'],
    ['Z=11, A=23. Barcha zarrachalar p+n+e?', '34','Z=11 A=23 p+n+e (11+11+1=23) 23-11=12 p+n+e=11+12+11=34','34','toliq_togri'],
    ['Z=26, A=56. Barcha zarrachalar p+n+e?', '82','26+26+4=56','56','xato_yechilgan'],
    ['Ikki atom. Ular qanday atomlar?', 'xlor izotoplari','A=17+17+18=52 Cl Ikkisi ham bir xil','Ikkisi ham bir xil','xato_yechilgan'],
    ['X — 6 p, Y — 6 p. Qaysi ikkitasi bitta elementga tegishli?', 'X va Y','X-6p 6n X=C Y-6p 8n X=C Topilsin X-Y',null,'toliq_togri'],
    ['Argon va kalsiy neytronlar soni farqi nechta?', '2','Ar Z=18 A=40 Ca Z=20 A=40 J:4','4','xato_yechilgan'],
    ['Z=8, A=16. Barcha zarrachalar p+n+e?', '24','8+9+7=24','24','xato_yechilgan'],
    ['Z=8, A=16. Barcha zarrachalar p+n+e?', '24','8+8+8=24','24','toliq_togri'],
    ['Yadro zaryadi +16, massa soni 32 bo‘lgan atomda nechta neytron bor?', '16','A = 32 - p16 = n16','n16','toliq_togri'],
    ['Yadro zaryadi +16, massa soni 32 bo‘lgan atomda nechta neytron bor?', '16','A = 32 - p15 = n16','n16','xato_yechilgan'],
    ['Qaysi atomda neytronlar soni eng ko‘p: ftor A = 19, azot A = 14?', 'ftor','F = 10 n','10 n','toliq_togri',['F']],
    ['Qaysi atomda neytronlar soni eng ko‘p: ftor A = 19, azot A = 14?', 'ftor','F = 11 n','11 n','xato_yechilgan',['F']],
    ['Qaysi atomda neytronlar soni eng ko‘p: ftor A = 19, azot A = 14?', 'ftor','Ftor Z=9 A=19 N=Z-A=10','Ftor','xato_yechilgan',['F']],
    ['Massa soni 32, elektronlar soni massa sonining yarmiga teng. Element?', 'oltingugurt','x+x=32, 2x=32, x=16 _ S✓','x=16','toliq_togri',['S']],
    ['Protonlar va elektronlar yig‘indisi 22, neytronlar 12 ta. Massa soni?', '23', 'p+e=22 n=12 11+12=23 _ Na','Na','toliq_togri'],
    ['Ikki atom. Ular qanday atomlar?', 'xlor izotoplari','izotoplar✓',null,'xato_yechilgan'],
    ['Ikki atom: 17 p va 18 n, 17 p va 20 n. Ular qanday atomlar?', 'xlor izotoplari','17 + 18 = 35 ³⁵Cl; 17 + 20 = 37 ³⁷Cl','37','toliq_togri'],
    ['Yadro zaryadi +29 bo‘lgan element?', 'mis','+29 Cu','Cu','toliq_togri',['Cu']],
    ['Atomda 20 ta proton bor. Nechta elektron bor?', '20','20p = 20e','20e','toliq_togri'],
    ['2-davr VI A guruh atomida nechta elektron bor?', '8','O = 8.','8','faqat_kalit'],
    ['Z=26 A=56. Barcha zarrachalar p+n+e?', '82','p+n+e=26+30+26=82 67 d.','82','toliq_togri'],
    ['Massa soni 15, neytronlar soni 8. Atom qaysi elementga tegishli?', 'azot','15 - 8 = 7 N = 7.','7','toliq_togri',['N']],
    ['Massa soni 56, neytronlar protonlardan 4 taga ko‘p. Element?', 'temir','26 56 Fe = 56. 56 - 4 = 52 : 2 = 26.','26','toliq_togri',['Fe']],
    ['Yadro zaryadi +29 bo‘lgan element?', 'mis','Cu','Cu','faqat_kalit',['Cu']],
  ]
  const savollar = cases.map(([shartMatn,togriKalit,,,,muqobilKalitlar],i)=>({raqam:i+41,shartMatn,togriKalit,muqobilKalitlar}))
  const masalalar = cases.map(([,,yozuv,hisobKalit,rang],i)=>({
    yozilganRaqam:i+41,yozuv,hisobKalit,mantiqTogri:rang!=='toliq_togri',yechimBor:yozuv.length>5
  }))
  t.mock.method(globalThis,'fetch',async()=>Response.json({content:[{type:'text',text:JSON.stringify({masalalar})}]}))
  const r = await daftarRasmlariniTekshir({rasmlar:[{buffer:Buffer.from('test')}], savollar,
    afzalProvayder:'anthropic',qatIyProvayder:true})
  assert.deepEqual(r.providerMeta.noaniqRaqamlar,[44])
  assert.deepEqual(r.natijalar.map(n=>n.rang),cases.map(c=>c[4]))
})

test('Qo‘lyozma — satr oxiri, takroriy raqam, noaniq hisob va bo‘sh qator', async t => {
  const old = process.env.ANTHROPIC_API_KEY
  process.env.ANTHROPIC_API_KEY = 'mock'
  t.after(() => {
    if (old === undefined) delete process.env.ANTHROPIC_API_KEY
    else process.env.ANTHROPIC_API_KEY = old
  })
  const cases = [
    ['15 ta proton, 16 ta neytron. Massa soni nechaga teng?', '31', 'p=15 → 31 n=16 M=15', '15'],
    ['20 ta proton. Nechta elektron bor?', '20', '20 p n=20 p=0 e=20', '20'],
    ['Yadro zaryadi +29 bo‘lgan element qaysi?', 'mis', 'Yadro zaryad tartib raqamiga teng bo‘ladi. Cu', null, ['Cu']],
    ['Massa soni 35, neytronlar soni 18. Atom qaysi elementga tegishli?', 'xlor', '35 - 18 = 17. Z = A - N. Xlor', '17',['Cl']],
    ['Massa soni 15, neytronlar soni 8. Atom qaysi elementga tegishli?', 'azot', '15 - 8 = 7 N = 7.', '7',['N']],
    ['Massa soni 27, neytronlar protonlardan 1 taga ko‘p. Element?', 'alyuminiy','Al = 27 = 14.', '14',['Al']],
    ['Yadro zaryadi +29 bo‘lgan element qaysi?', 'mis','Yadro zaryad tartib raqamga teng bo‘ladi. Ca',null,['Cu']],
    ['Massa soni 15, neytronlar soni 8. Atom qaysi elementga tegishli?', 'azot', '15 - 8 = 7', '7',['N']],
  ]
  const savollar = cases.map(([shartMatn,togriKalit,,,muqobilKalitlar],i)=>({raqam:31+i,shartMatn,togriKalit,muqobilKalitlar}))
  const masalalar = cases.map(([,,yozuv,hisobKalit],i)=>({
    yozilganRaqam:31+i,yozuv:(31+i)+') '+yozuv,hisobKalit,yechimBor:false,mantiqTogri:false,qismanOchirilgan:i===5
  }))
  masalalar.push({yozilganRaqam:40,yozuv:'p = 12 n = 12 e⁻ = 12',hisobKalit:'12',yechimBor:true,mantiqTogri:true})
  savollar.push({raqam:40,togriKalit:'12, 12, 12',shartMatn:'Proton, neytron va elektronlar sonini toping.'})
  masalalar.push({yozilganRaqam:39,yozuv:null,hisobKalit:null,yechimBor:false})
  savollar.push({raqam:39,togriKalit:'1'})
  t.mock.method(globalThis,'fetch',async()=>Response.json({content:[{type:'text',text:JSON.stringify({masalalar})}]}))
  const r=await daftarRasmlariniTekshir({rasmlar:[{buffer:Buffer.from('image')}],savollar,afzalProvayder:'anthropic',qatIyProvayder:true})
  assert.equal(r.ok,true)
  assert.deepEqual(r.providerMeta.noaniqRaqamlar,[31,32,36,37])
  assert.deepEqual(r.natijalar.slice(2,5).map(x=>x.rang),Array(3).fill('toliq_togri'))
  assert.equal(r.natijalar[6].oqilganKalit,'Ca')
  assert.notEqual(r.natijalar[7].rang,'toliq_togri')
  assert.equal(r.natijalar.find(x=>x.raqam===39).rang,'yechilmagan')
  assert.equal(r.natijalar.find(x=>x.raqam===40).rang,'toliq_togri')
  assert.equal(r.providerMeta.qabulQilinganBetlarSoni,1)
})

test('Qo‘shni bet cheti to‘liq hisobni to‘smaydi, aniq javob esa saqlanadi', async t => {
  const old = process.env.ANTHROPIC_API_KEY
  process.env.ANTHROPIC_API_KEY = 'mock'
  t.after(()=>{ if (old === undefined) delete process.env.ANTHROPIC_API_KEY
    else process.env.ANTHROPIC_API_KEY = old })
  const betlar = [
    [{yozilganRaqam:3,yozuv:'3) F',yechimBor:false},{yozilganRaqam:4,yozuv:'4) 17 ... 17',yechimBor:false}],
    [{yozilganRaqam:3,yozuv:'Fe 26 + 30 + 26 = 82',hisobKalit:'82',yechimBor:true,mantiqTogri:true},
      {yozilganRaqam:4,yozuv:'17 + 17 = 34',hisobKalit:'34',yechimBor:true,mantiqTogri:true}],
  ]
  t.mock.method(globalThis,'fetch',async(_,opts)=>{
    const i = Number(Buffer.from(JSON.parse(opts.body).messages[0].content[0].source.data,'base64').toString())
    return Response.json({content:[{type:'text',text:JSON.stringify({masalalar:betlar[i]})}]})
  })
  const run = ()=>daftarRasmlariniTekshir({rasmlar:['0','1'].map(n=>({buffer:Buffer.from(n)})),
    savollar:[{raqam:3,togriKalit:'82'},{raqam:4,togriKalit:'34'}],afzalProvayder:'anthropic',qatIyProvayder:true})
  const r=await run()
  assert.equal(r.ok,true)
  assert.equal(r.providerMeta.masalaBetlari[3],2)
  betlar[0][0].hisobKalit='F'
  assert.equal((await run()).xatoTuri,'raqam_zid')
})

test('Ikki o‘qish — mustaqil tasdiq, zid javob, qisqa qayta tekshiruv va vaqt uzilishi', async t => {
  for (const key of ['ANTHROPIC_API_KEY','GEMINI_API_KEY','GEMINI_API_KEY_2']) {
    const old=process.env[key]
    process.env[key]='mock'
    t.after(()=>{ if(old===undefined) delete process.env[key]; else process.env[key]=old })
  }
  const run=()=>daftarRasmlariniTekshir({rasmlar:[{buffer:Buffer.from('sahifa')}],
    savollar:[{raqam:1,togriKalit:'20',shartMatn:'maxfiy shart'},{raqam:2,togriKalit:'5'}],
    solishtir:true})
  let qayta='19', uzildi=false, soni=0
  const sorovlar=[]
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    sorovlar.push(opts.body)
    const claude=url.includes('anthropic')
    if (!claude && uzildi) return new Response('',{status:400})
    const takror=opts.body.includes('Faqat shu raqamlar')
    if(takror) soni++
    const x=claude ? (takror?qayta:'19') : '20'
    const masalalar=[{yozilganRaqam:1,yozuv:'10+10='+x,hisobKalit:x,yechimBor:true,mantiqTogri:true}]
    if(!takror) masalalar.push({yozilganRaqam:2,yozuv:'3+2=5',hisobKalit:'5',yechimBor:true,mantiqTogri:true})
    const text=JSON.stringify({masalalar})
    return Response.json(claude?{content:[{type:'text',text}]}:{candidates:[{content:{parts:[{text}]}}]})
  })
  const a=await run()
  assert.equal(a.xatoTuri,'korik')
  assert.deepEqual(a.providerMeta.noaniqRaqamlar,[1])
  assert.equal(a.providerMeta.taklif[2].rang,'toliq_togri')
  assert.deepEqual(a.uringanRaqamlar,[])
  assert.equal(soni,1)
  qayta='20'
  const b=await run()
  assert.equal(b.ok,true)
  assert.equal(b.jami.yashilSoni,2)
  assert.equal(soni,2)
  uzildi=true
  const c=await run()
  assert.equal(c.xatoTuri,'tarmoq')
  assert.equal(c.ok,false)
  assert.ok(!sorovlar.some(s=>s.includes('maxfiy shart')))
})
