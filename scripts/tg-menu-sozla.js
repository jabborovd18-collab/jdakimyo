// scripts/tg-menu-sozla.js
// @jdakimyouzbot ning chap pastki Menu tugmasini Telegram Mini App (/tg) ga ulash.
// Ishga tushirish: node --env-file=.env scripts/tg-menu-sozla.js
import { menyuTugmasiniQoy } from '../lib/telegram.js'

const URL = process.env.TG_ARENA_URL || 'https://www.jdakimyo.uz/tg'
const MATN = '🎮 O‘yinlar'

const res = await menyuTugmasiniQoy({ matn: MATN, url: URL })
console.log('[Telegram Menu Button]', JSON.stringify(res, null, 2))
if (!res?.ok) process.exit(1)
