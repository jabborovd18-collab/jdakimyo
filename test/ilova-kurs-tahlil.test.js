import { test } from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'node:module'
register(new URL('./helpers/ilova-loader-hooks.mjs', import.meta.url))
const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const { GET } = await import('../app/api/admin/ilova-kurs/tahlil/route.js')
const get = q => GET(new Request('http://localhost/api/admin/ilova-kurs/tahlil?' + q))
function setup(role = 'superadmin') {
  resetMocks()
  mockState.session = { user: { id: 'a', role } }
  const users = Array.from({length: 1257}, (_,i) => ({id: String(i)}))
  const user = {
    findUnique: async () => ({role,isBanned:false}),
    count: async () => users.length,
    findMany: async ({skip,take,orderBy}) => {
      assert.deepEqual(orderBy,[{fullName:'asc'},{id:'asc'}])
      return users.slice(skip,skip+take)
    }
  }
  mockState.prisma = { user }
  return user
}

test('Tahlil: 1257 ta yozuv, sahifalar va oxirgi chegara', async () => {
  setup()
  const seen = new Set()
  for (let page=1; page<=13; page++) {
    const res = await get('size=100&page='+page)
    const data = await res.json()
    assert.equal(data.pages,13)
    assert.equal(data.rows.length,page===13 ? 57 : 100)
    data.rows.forEach(r => seen.add(r.id))
  }
  assert.equal(seen.size,1257)
  assert.equal((await (await get('page=90000')).json()).page,51)
})
test('Moderator, yaroqsiz filtr va ortiqcha hajm', async () => {
  setup('moderator')
  assert.equal((await get('uid=1')).status,403)
  setup()
  for(const q of ['size=5000','page=-1','tur=constructor']) assert.equal((await get(q)).status,400)
})
test('Kurs, qidiruv va tafsilot chegarasi', async () => {
  const user = setup()
  user.findMany = async ({where,select}) => {
    assert.equal(where.OR[0].username.contains,'ali')
    assert.equal(where.kursAzoliklar.some.kursId,'k')
    assert.equal(where.masalaTopshiriqlar.some.otdi,false)
    assert.equal(select._count.select.videoKorishlar.where.video.kursId,'k')
    return []
  }
  assert.equal((await get('kurs=k&q=@ali&tur=masala')).status,200)
  user.findFirst = async ({where,select}) => {
    assert.equal(where.kursAzoliklar.some.kursId,'k')
    assert.equal(select.kursUrinishlar.take,5)
    assert.equal(select.masalaTopshiriqlar.select.rasmUrllar,undefined)
    return null
  }
  assert.equal((await get('kurs=k&uid=1')).status,404)
})