'use client'

import Ikon from '@/components/Ikon'
import css from './IlovaArena.module.css'

export function ArenaKarta({ och }) {
  return (
    <button type="button" className={css.kirish} onClick={() => och('duel', 'oyinlar')}>
      <span className={css.nishon}><Ikon nom="oyin" olcham={26} /></span>
      <span><strong>Kimyoviy o‘yinlar</strong><small>5 ta o‘yin · Arena</small></span>
      <Ikon nom="ong" olcham={19} />
    </button>
  )
}
