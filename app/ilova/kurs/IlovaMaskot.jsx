'use client'

import { useId } from 'react'

/**
 * JDA Kimyo — "Tungi Mushuk" doimiy jonli maskot komponenti.
 * Holatlar:
 *  - 'salom'      : odatiy do'stona laboratoriya holati
 *  - 'tekshirish' : lupa bilan daftarni tekshirish
 *  - 'bayram'     : g'alaba / yuqori natija (sakrash + uchqunlar)
 *  - 'dalda'      : xato chiqqanda qo'llab-quvvatlash
 *  - 'uyqu'       : bo'sh / dam olish holati
 *  - 'sayohat'    : Jumanji yo'lagi yo'lboshchisi (yorqin kompas + xarita)
 *  - 'boss'       : Masala Boss / Duel jangovar holati (ko'zoynak ko'zga tushgan + oltin kolba)
 *  - 'qulf'       : bulutlar ortidan qiziqib mo'ralash holati
 *  - 'ogoh'       : so'nggi chora ogohlantirishi (katta hayratli ko'zlar + "!")
 *  - 'qirol'      : oltin toj bilan g'olib / chorak yakuni
 *  - 'asabiy'     : choy piyolasi va chimirilgan qosh bilan kutayotgan asabiy holat
 */
export default function IlovaMaskot({
  holat = 'salom',
  olcham = 88,
  xabar = '',
  izoh = '',
  kirishAnim = false,
  className = '',
}) {
  const uid = useId().replace(/:/g, '')
  const isCheck = holat === 'tekshirish'
  const isWin = holat === 'bayram' || holat === 'qirol'
  const isKing = holat === 'qirol'
  const isHelp = holat === 'dalda'
  const isSleep = holat === 'uyqu'
  const isJourney = holat === 'sayohat'
  const isBoss = holat === 'boss'
  const isLocked = holat === 'qulf'
  const isWarn = holat === 'ogoh'
  const isGrumpy = holat === 'asabiy'

  const furId = `jdaFur_${uid}`
  const earId = `jdaEar_${uid}`
  const eyeId = `jdaEye_${uid}`
  const coatId = `jdaCoat_${uid}`
  const liqId = `jdaLiq_${uid}`

  const liqStart = isBoss ? '#fbbf24' : isGrumpy ? '#fb7185' : isJourney ? '#38bdf8' : '#22d3ee'
  const liqEnd = isBoss ? '#f97316' : isGrumpy ? '#f97316' : isJourney ? '#a855f7' : '#10b981'
  const goggleStroke = isBoss ? '#fbbf24' : isGrumpy ? '#fb7185' : '#22d3ee'

  const svg = (
    <svg
      viewBox="0 0 400 410"
      width={olcham}
      height={olcham}
      aria-label="JDA Kimyo laboratoriya yordamchisi"
      className={`shrink-0 select-none ${
        isWin || isBoss ? 'jda-mushuk-bayram' : 'jda-mushuk-nafas'
      } ${kirishAnim ? 'jda-mushuk-kirish' : ''}`}
    >
      <defs>
        <radialGradient id={furId} cx="44%" cy="34%" r="64%">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="60%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </radialGradient>
        <linearGradient id={earId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={isBoss ? '#d97706' : '#0e7490'} />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id={eyeId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={isBoss ? '#fde68a' : '#67e8f9'} />
          <stop offset="100%" stopColor={isBoss ? '#f59e0b' : '#0ea5e9'} />
        </linearGradient>
        <linearGradient id={coatId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#f8fafc" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id={liqId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={liqStart} />
          <stop offset="100%" stopColor={liqEnd} />
        </linearGradient>
      </defs>

      {/* Pol soyasi */}
      <ellipse cx="200" cy="378" rx="92" ry="14" fill="#020617" opacity="0.72" />

      {/* Jonli dum */}
      <g className="jda-mushuk-dum">
        <path
          d="M 134 334 C 66 344 48 286 78 248 C 90 232 110 242 102 262 C 92 288 110 306 144 304 Z"
          fill={`url(#${furId})`}
          stroke="#0b1120"
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
        <path d="M 78 248 C 88 235 104 240 102 256 C 92 262 82 260 78 248 Z" fill="#e2e8f0" />
      </g>

      {/* Oyoqchalar */}
      <ellipse cx="164" cy="364" rx="26" ry="14" fill={`url(#${furId})`} stroke="#0b1120" strokeWidth="5" />
      <ellipse cx="236" cy="364" rx="26" ry="14" fill={`url(#${furId})`} stroke="#0b1120" strokeWidth="5" />

      {/* Laboratoriya oq xalati va oltin galstuk */}
      <path
        d="M 134 228 C 122 266 118 318 128 352 L 272 352 C 282 318 278 266 266 228 Z"
        fill={`url(#${coatId})`}
        stroke="#0b1120"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />
      <polygon points="170,226 230,226 200,284" fill="#0f172a" stroke="#0b1120" strokeWidth="3.5" />
      <polygon points="194,232 206,232 208,266 200,278 192,266" fill="#f59e0b" stroke="#0b1120" strokeWidth="2.5" />
      <polygon
        points="170,226 148,236 164,274 188,282"
        fill="#ffffff"
        stroke="#0b1120"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      <polygon
        points="230,226 252,236 236,274 212,282"
        fill="#ffffff"
        stroke="#0b1120"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      <line x1="200" y1="284" x2="200" y2="352" stroke="#94a3b8" strokeWidth="2.8" />
      <circle cx="209" cy="304" r="3.5" fill="#1e293b" />
      <circle cx="209" cy="328" r="3.5" fill="#1e293b" />
      <rect x="224" y="288" width="32" height="26" rx="5" fill="#f1f5f9" stroke="#64748b" strokeWidth="2.2" />
      <line x1="234" y1="276" x2="236" y2="288" stroke="#06b6d4" strokeWidth="4" strokeLinecap="round" />
      <line x1="245" y1="278" x2="245" y2="288" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" />

      {/* Chap qo'l (holatga qarab: lupa, kompas/xarita yoki oddiy) */}
      {isCheck ? (
        <g>
          <path
            d="M 134 242 C 98 248 80 264 86 280 C 92 292 110 288 122 272"
            fill={`url(#${coatId})`}
            stroke="#0b1120"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <g transform="translate(52, 200) rotate(-18)">
            <line x1="24" y1="34" x2="38" y2="70" stroke="#1e293b" strokeWidth="9" strokeLinecap="round" />
            <line x1="24" y1="34" x2="38" y2="70" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
            <circle cx="16" cy="16" r="27" fill="#22d3ee" fillOpacity="0.2" stroke="#22d3ee" strokeWidth="5" />
            <path d="M 2 5 A 17 17 0 0 1 23 -1" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" opacity="0.8" />
          </g>
          <ellipse cx="88" cy="278" rx="14" ry="11" fill={`url(#${furId})`} stroke="#0b1120" strokeWidth="4.2" />
        </g>
      ) : isJourney ? (
        <g>
          <path
            d="M 134 242 C 96 244 76 260 84 278 C 92 290 112 284 126 270"
            fill={`url(#${coatId})`}
            stroke="#0b1120"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          {/* Yo'lboshchi yorqin kompas */}
          <g transform="translate(74, 240)">
            <circle cx="0" cy="0" r="24" fill="#091229" stroke="#fbbf24" strokeWidth="4" />
            <circle cx="0" cy="0" r="17" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="3 3" />
            <polygon points="0,-13 5,0 0,3 -5,0" fill="#22d3ee" />
            <polygon points="0,13 5,0 0,-3 -5,0" fill="#f97316" />
            <circle cx="0" cy="0" r="3" fill="#ffffff" />
          </g>
          <ellipse cx="86" cy="274" rx="13.5" ry="10.5" fill={`url(#${furId})`} stroke="#0b1120" strokeWidth="4.2" />
        </g>
      ) : isGrumpy ? (
        <g>
          <path
            d="M 134 242 C 98 248 80 264 86 280 C 92 292 110 288 122 272"
            fill={`url(#${coatId})`}
            stroke="#0b1120"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          {/* Issiq choy piyolasi / krujka */}
          <g transform="translate(68, 250)">
            <path d="M 16 4 Q 12 -6 17 -14" fill="none" stroke="#bae6fd" strokeWidth="2.8" strokeLinecap="round" opacity="0.8" />
            <path d="M 27 3 Q 31 -7 26 -16" fill="none" stroke="#fde68a" strokeWidth="2.6" strokeLinecap="round" opacity="0.75" />
            <path
              d="M 4 8 L 38 8 C 38 26 31 35 21 35 C 11 35 4 26 4 8 Z"
              fill="#1e293b"
              stroke="#fb7185"
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path d="M 38 12 C 47 12 47 25 36 25" fill="none" stroke="#fb7185" strokeWidth="3.2" strokeLinecap="round" />
            <ellipse cx="21" cy="8" rx="16" ry="4" fill="#d97706" stroke="#fb7185" strokeWidth="2" />
          </g>
          <ellipse cx="90" cy="284" rx="14" ry="11" fill={`url(#${furId})`} stroke="#0b1120" strokeWidth="4.2" />
        </g>
      ) : (
        <g>
          <path
            d="M 134 242 C 102 252 84 274 96 294 C 106 306 124 294 130 278"
            fill={`url(#${coatId})`}
            stroke="#0b1120"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <ellipse cx="98" cy="291" rx="14" ry="11" fill={`url(#${furId})`} stroke="#0b1120" strokeWidth="4.2" />
        </g>
      )}

      {/* O'ng qo'l va porlayotgan Erlenmeyer kolbasi */}
      <path
        d={
          isWin || isBoss
            ? 'M 266 242 C 304 222 316 192 302 176 C 292 164 276 174 274 218'
            : 'M 266 242 C 296 250 314 268 308 286 C 302 298 284 296 274 278'
        }
        fill={`url(#${coatId})`}
        stroke="#0b1120"
        strokeWidth="5.2"
        strokeLinecap="round"
      />

      <g
        transform={`translate(${isWin || isBoss ? 314 : 318}, ${isWin || isBoss ? 168 : 246}) rotate(${isWin || isBoss ? 8 : -7})`}
      >
        <path
          d="M -8 -30 L 8 -30 L 10 -6 L 26 28 A 7 7 0 0 1 20 38 L -20 38 A 7 7 0 0 1 -26 28 L -10 -6 Z"
          fill="#091024"
          fillOpacity="0.82"
          stroke={isBoss ? '#fbbf24' : '#38bdf8'}
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <path
          d="M -14 10 L 14 10 L 22 27 A 4 4 0 0 1 18 33 L -18 33 A 4 4 0 0 1 -22 27 Z"
          fill={`url(#${liqId})`}
        />
        <rect x="-12" y="-35" width="24" height="6" rx="3" fill="#e0f2fe" stroke="#0b1120" strokeWidth="2.2" />
        <circle cx="-2" cy="-44" r="4.5" fill={liqStart} className="jda-pufak-1" />
        <circle cx="9" cy="-54" r="3.2" fill="#fbbf24" className="jda-pufak-2" />
      </g>
      <ellipse
        cx={isWin || isBoss ? 302 : 305}
        cy={isWin || isBoss ? 186 : 282}
        rx="13.5"
        ry="10.5"
        fill={`url(#${furId})`}
        stroke="#0b1120"
        strokeWidth="4.2"
      />

      {/* Quloqlar (chap quloq nozik qimirlaydi) */}
      <g className="jda-mushuk-quloq">
        <path
          d="M 110 134 C 94 74 108 46 134 56 C 150 64 166 86 174 102 Z"
          fill={`url(#${furId})`}
          stroke="#0b1120"
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
        <path d="M 118 122 C 109 80 118 65 134 72 C 145 78 156 94 162 106 Z" fill={`url(#${earId})`} />
      </g>
      <path
        d="M 290 134 C 306 74 292 46 266 56 C 250 64 234 86 226 102 Z"
        fill={`url(#${furId})`}
        stroke="#0b1120"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />
      <path d="M 282 122 C 291 80 282 65 266 72 C 255 78 244 94 238 106 Z" fill={`url(#${earId})`} />

      {/* Bosh */}
      <path
        d="M 102 162 C 98 112 140 88 200 88 C 260 88 302 112 298 162 C 306 184 296 212 272 224 C 246 238 220 242 200 242 C 180 242 154 238 128 224 C 104 212 94 184 102 162 Z"
        fill={`url(#${furId})`}
        stroke="#0b1120"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />

      {/* Bosh tepasidagi jun tutami */}
      <path
        d="M 186 90 Q 198 62 214 82 Q 222 72 222 92"
        fill={`url(#${furId})`}
        stroke="#0b1120"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Oq tumshuq va lunj */}
      <path
        d="M 142 192 C 142 172 170 166 200 166 C 230 166 258 172 258 192 C 258 222 232 238 200 238 C 168 238 142 222 142 192 Z"
        fill="#e2e8f0"
        opacity="0.95"
      />

      {/* Peshona chiziqlari */}
      <path
        d="M 188 104 L 190 120 M 200 100 L 200 124 M 212 104 L 210 120"
        fill="none"
        stroke={isBoss ? '#fbbf24' : '#38bdf8'}
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.65"
      />

      {/* Ko'zlar */}
      {isSleep ? (
        <g fill="none" stroke="#e2e8f0" strokeWidth="4.2" strokeLinecap="round">
          <path d="M 140 165 Q 158 175 176 165" />
          <path d="M 224 165 Q 242 175 260 165" />
          <text x="292" y="74" fill="#38bdf8" fontFamily="sans-serif" fontWeight="800" fontSize="22" stroke="none">
            Z
          </text>
          <text x="312" y="54" fill="#fbbf24" fontFamily="sans-serif" fontWeight="800" fontSize="16" stroke="none">
            z
          </text>
        </g>
      ) : (
        <g className="jda-mushuk-kozyum">
          <ellipse cx="158" cy="164" rx="22" ry={isWin || isLocked ? 24 : 23} fill="#0b1120" />
          <ellipse cx="158" cy="165" rx="17.5" ry={isWin || isLocked ? 19.5 : 18.5} fill={`url(#${eyeId})`} />
          <ellipse cx="158" cy="166" rx={isCheck || isBoss ? 8 : 10.5} ry="12" fill="#050816" />
          <circle cx="150" cy="156" r="6.8" fill="#ffffff" />
          <circle cx="166" cy="173" r="3" fill="#ffffff" opacity="0.9" />

          <ellipse cx="242" cy="164" rx="22" ry={isWin || isLocked ? 24 : 23} fill="#0b1120" />
          <ellipse cx="242" cy="165" rx="17.5" ry={isWin || isLocked ? 19.5 : 18.5} fill={`url(#${eyeId})`} />
          <ellipse cx="242" cy="166" rx={isCheck || isBoss ? 8 : 10.5} ry="12" fill="#050816" />
          <circle cx="234" cy="156" r="6.8" fill="#ffffff" />
          <circle cx="250" cy="173" r="3" fill="#ffffff" opacity="0.9" />

          {/* Qoshlar (holatga qarab dinamik) */}
          {isGrumpy ? (
            <>
              <path d="M 134 143 L 180 156 L 180 144 L 134 144 Z" fill="#1e293b" />
              <path d="M 266 143 L 220 156 L 220 144 L 266 144 Z" fill="#1e293b" />
              <path d="M 134 141 L 179 156" fill="none" stroke="#fb7185" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M 266 141 L 221 156" fill="none" stroke="#fb7185" strokeWidth="4.5" strokeLinecap="round" />
            </>
          ) : isBoss ? (
            <>
              <path d="M 138 134 L 176 144" fill="none" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
              <path d="M 262 134 L 224 144" fill="none" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
            </>
          ) : isLocked ? (
            <>
              <path d="M 138 138 Q 158 124 174 134" fill="none" stroke="#94a3b8" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M 226 138 Q 242 132 260 139" fill="none" stroke="#94a3b8" strokeWidth="3.2" strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d="M 140 137 Q 158 128 174 137" fill="none" stroke="#94a3b8" strokeWidth="3.2" strokeLinecap="round" opacity="0.8" />
              <path d="M 226 137 Q 242 128 260 137" fill="none" stroke="#94a3b8" strokeWidth="3.2" strokeLinecap="round" opacity="0.8" />
            </>
          )}
        </g>
      )}

      {/* Himoya ko'zoynagi (Boss holatida ko'z ustiga tushadi!) */}
      <g transform={isBoss ? 'translate(0, 62)' : undefined}>
        <path d="M 102 128 Q 200 112 298 128" fill="none" stroke="#0b1120" strokeWidth="9" />
        <rect
          x="122"
          y="76"
          width="156"
          height="52"
          rx="22"
          fill={isBoss ? 'rgba(15, 23, 42, 0.42)' : '#0f172a'}
          stroke={goggleStroke}
          strokeWidth="4.2"
        />
        <rect
          x="133"
          y="85"
          width="60"
          height="34"
          rx="14"
          fill={isBoss ? '#fef08a' : '#a5f3fc'}
          fillOpacity={isBoss ? '0.32' : '0.72'}
          stroke={goggleStroke}
          strokeWidth="1.8"
        />
        <rect
          x="207"
          y="85"
          width="60"
          height="34"
          rx="14"
          fill={isBoss ? '#fef08a' : '#a5f3fc'}
          fillOpacity={isBoss ? '0.32' : '0.72'}
          stroke={goggleStroke}
          strokeWidth="1.8"
        />
        <line x1="143" y1="91" x2="164" y2="113" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.72" />
        <line x1="217" y1="91" x2="238" y2="113" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.72" />
      </g>

      {/* Burun va og'iz */}
      <path d="M 191 182 Q 200 179 209 182 Q 205 192 200 193 Q 195 192 191 182 Z" fill="#0f172a" stroke="#0b1120" strokeWidth="2.5" />
      {isWarn ? (
        <ellipse cx="200" cy="204" rx="9" ry="11" fill="#0f172a" stroke="#0b1120" strokeWidth="2.5" />
      ) : isGrumpy ? (
        <path d="M 183 204 Q 200 192 217 204" fill="none" stroke="#0b1120" strokeWidth="4" strokeLinecap="round" />
      ) : isHelp || isLocked ? (
        <path d="M 186 200 Q 200 205 214 198" fill="none" stroke="#0b1120" strokeWidth="3.6" strokeLinecap="round" />
      ) : isSleep ? (
        <path d="M 190 200 Q 200 204 210 200" fill="none" stroke="#0b1120" strokeWidth="3.2" strokeLinecap="round" />
      ) : (
        <>
          <path d="M 183 196 Q 192 206 200 195 Q 208 206 217 196" fill="none" stroke="#0b1120" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M 191 200 Q 200 214 209 200 Z" fill="#f97316" opacity="0.88" stroke="#0b1120" strokeWidth="2.2" />
        </>
      )}

      {/* Mo'ylovlar */}
      <g stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" opacity="0.72">
        <line x1="126" y1="184" x2="86" y2="176" />
        <line x1="124" y1="194" x2="84" y2="196" />
        <line x1="128" y1="204" x2="90" y2="212" />
        <line x1="274" y1="184" x2="314" y2="176" />
        <line x1="276" y1="194" x2="316" y2="196" />
        <line x1="272" y1="204" x2="310" y2="212" />
      </g>

      {/* Oltin toj (Qirol holati) */}
      {isKing && (
        <g transform="translate(200, 56)">
          <path
            d="M -38 14 L -46 -18 L -18 -2 L 0 -24 L 18 -2 L 46 -18 L 38 14 Z"
            fill="#fbbf24"
            stroke="#92400e"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <circle cx="0" cy="-24" r="5" fill="#22d3ee" />
          <circle cx="-46" cy="-18" r="4" fill="#fde68a" />
          <circle cx="46" cy="-18" r="4" fill="#fde68a" />
        </g>
      )}

      {/* Bayram / Boss / Qulf / Ogoh uchqunlari */}
      {(isWin || isBoss) && (
        <g>
          <path d="M 74 92 L 78 82 L 82 92 L 92 96 L 82 100 L 78 110 L 74 100 L 64 96 Z" fill="#fbbf24" />
          <path d="M 322 88 L 325 80 L 328 88 L 336 91 L 328 94 L 325 102 L 322 94 L 314 91 Z" fill={isBoss ? '#f97316' : '#22d3ee'} />
        </g>
      )}
      {isLocked && (
        <text x="298" y="88" fill="#38bdf8" fontFamily="sans-serif" fontWeight="900" fontSize="34">
          ?
        </text>
      )}
      {isWarn && (
        <g>
          <circle cx="308" cy="76" r="22" fill="#f59e0b" stroke="#0b1120" strokeWidth="4" />
          <text x="308" y="86" textAnchor="middle" fill="#0b1120" fontFamily="sans-serif" fontWeight="900" fontSize="28">
            !
          </text>
        </g>
      )}
      {isGrumpy && (
        <g stroke="#fb7185" strokeWidth="4" fill="none" strokeLinecap="round">
          <path d="M 294 82 Q 304 90 302 100" />
          <path d="M 318 82 Q 308 90 310 100" />
          <path d="M 294 114 Q 304 106 302 96" />
          <path d="M 318 114 Q 308 106 310 96" />
        </g>
      )}
    </svg>
  )

  if (!xabar && !izoh) {
    return <div className={`inline-flex items-center justify-center ${className}`}>{svg}</div>
  }

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {svg}
      <div className="min-w-0 rounded-2xl border border-cyan-400/25 bg-[var(--ilova-surface)] px-3.5 py-2.5 text-left">
        {xabar && <p className="text-xs font-bold text-white leading-snug">{xabar}</p>}
        {izoh && <p className="text-xs text-slate-300 mt-0.5 leading-snug">{izoh}</p>}
      </div>
    </div>
  )
}
