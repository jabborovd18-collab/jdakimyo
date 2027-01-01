'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { oyinTop } from '@/games/registry'
import { modulOyinYuklovchi } from '@/games/loaders'
import LegacyArenaRunner from '@/games/_sdk/LegacyArenaRunner'
import GameShell from '@/games/_sdk/GameShell'
import { useTgMiniApp } from '../../TgMiniAppProvider'
import css from '../../TgArena.module.css'

export default function TgOyinSahifa() {
  const params = useParams()
  const router = useRouter()
  const { holat, user, arenaProfil, tema, profilYangila, yangila, tg } = useTgMiniApp()

  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug || ''
  const oyin = oyinTop(slug)
  const [ModulKomp, setModulKomp] = useState(null)
  const [yuklashXato, setYuklashXato] = useState(false)

  const orqaga = useCallback(() => {
    tg.haptic.tap()
    yangila()
    router.push('/tg')
  }, [router, tg.haptic, yangila])

  // Modulli (kelajakdagi) o'yinlarni dinamik yuklash
  useEffect(() => {
    if (!oyin || oyin.adapter === 'legacy-iframe') return undefined
    let faol = true
    const yuklovchi = modulOyinYuklovchi(oyin.slug)
    if (!yuklovchi) {
      setYuklashXato(true)
      return undefined
    }
    yuklovchi()
      .then((mod) => {
        if (faol) setModulKomp(() => mod.default || mod.Oyin || null)
      })
      .catch(() => {
        if (faol) setYuklashXato(true)
      })
    return () => {
      faol = false
    }
  }, [oyin])

  // Telegram native BackButton (legacy runner o'zi ichki arenaBack bilan boshqaradi)
  useEffect(() => {
    if (!oyin || oyin.adapter === 'legacy-iframe') return undefined
    return tg.setBackButton(orqaga)
  }, [oyin, tg, orqaga])

  if (!oyin) {
    return (
      <main className={css.markazHolat}>
        <div className={css.markazKarta}>
          <h1 style={{ fontSize: 20, fontWeight: 850 }}>O‘yin topilmadi</h1>
          <p style={{ fontSize: 13.5, color: 'var(--tg-muted)' }}>
            Bu o‘yin o‘chirilgan yoki manzil noto‘g‘ri.
          </p>
          <button type="button" onClick={() => router.push('/tg')} className={css.asosiyBtn}>
            O‘yinlarga qaytish
          </button>
        </div>
      </main>
    )
  }

  if (holat === 'yuklanmoqda') {
    return (
      <main className={css.markazHolat}>
        <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--tg-muted)' }}>
          {oyin.nomi} yuklanmoqda…
        </p>
      </main>
    )
  }

  if (holat !== 'tayyor') {
    router.replace('/tg')
    return null
  }

  if (oyin.adapter === 'legacy-iframe') {
    return (
      <LegacyArenaRunner
        legacyIndex={oyin.legacyIndex}
        nomi={oyin.nomi}
        hisob={user?.id || user?.userId || 'tg'}
        tema={tema}
        tg={tg}
        onYopish={orqaga}
        onArenaProfilYangilandi={profilYangila}
      />
    )
  }

  return (
    <GameShell
      nomi={oyin.nomi}
      jamiLp={arenaProfil?.jamiLp ?? 0}
      ligaNomi={arenaProfil?.ligaNomi || 'Bronza'}
      onOrqaga={orqaga}
      onUlashish={() => tg.shareDeepLink(`oyin_${oyin.slug}`, `🧪 ${oyin.nomi} o‘yinida bellashamiz!`)}
    >
      {yuklashXato ? (
        <div className={css.markazHolat}>
          <p style={{ color: 'var(--tg-muted)' }}>O‘yin modulini yuklab bo‘lmadi.</p>
          <button type="button" onClick={orqaga} className={css.asosiyBtn}>
            O‘yinlarga qaytish
          </button>
        </div>
      ) : ModulKomp ? (
        <ModulKomp
          oyin={oyin}
          user={user}
          arenaProfil={arenaProfil}
          tema={tema}
          tg={tg}
          onProfilYangilandi={profilYangila}
          onYopish={orqaga}
        />
      ) : (
        <div className={css.markazHolat}>
          <p style={{ color: 'var(--tg-muted)' }}>O‘yin ochilmoqda…</p>
        </div>
      )}
    </GameShell>
  )
}
