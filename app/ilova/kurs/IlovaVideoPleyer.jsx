'use client'

import { useRef } from 'react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import IlovaVideoVaqtSatri, { videoVaqtChiz } from './IlovaVideoVaqtSatri'
import { useIlovaVideoNazorat, VIDEO_TEZLIKLAR } from './useIlovaVideoNazorat'

export function davomiylikFormat(soniya) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  if (!s) return ''
  const soat = Math.floor(s / 3600)
  const min = Math.floor((s % 3600) / 60)
  const qolgan = s % 60
  if (soat > 0) return `${soat}:${String(min).padStart(2, '0')}:${String(qolgan).padStart(2, '0')}`
  return `${min}:${String(qolgan).padStart(2, '0')}`
}

export default function IlovaVideoPleyer({ video, username = '', userId = '', avtomatikOch = false, boshlanishSoniya = null, tugashSoniya = null, qismNomi = null, onTugallandi = null }) {
  const vaqtSatriRef = useRef(null)
  const v = useIlovaVideoNazorat({ video, avtomatikOch, boshlanishSoniya, tugashSoniya, qismNomi, onTugallandi, vaqtSatriRef })

  const tezlikniAlmashtir = () => {
    const idx = VIDEO_TEZLIKLAR.indexOf(v.tezlik)
    v.setTezlik(VIDEO_TEZLIKLAR[(idx + 1) % VIDEO_TEZLIKLAR.length])
    v.panelniKorsatVaRejala(false)
  }

  const belgi = username ? `@${username}${userId ? ` · #${userId}` : ''}` : 'JDA KIMYO'
  const hajmMb = video?.hajmBayt ? (video.hajmBayt / 1024 / 1024).toFixed(1) : null
  const vaqtMatn = davomiylikFormat(video?.davomiylikSoniya || v.korish.jamiSoniya)

  if (!v.oynatilmoqda || !v.manba) {
    return (
      <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs text-[var(--ilova-muted)]">
          <div className="flex flex-wrap items-center gap-2">
            {vaqtMatn && (
              <span className="inline-flex items-center gap-1 text-cyan-300 font-semibold">
                <Ikon nom="vaqt" olcham={12} />
                {vaqtMatn}
              </span>
            )}
            {hajmMb && <span>{hajmMb} MB</span>}
            <span>{video?.manbaTuri === 'gdrive' ? 'Drive Oqim' : 'R2 Tezkor Oqim'}</span>
            {v.majburiyRejim && !v.korish.tugallandi && (
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-200">
                Majburiy ({v.korish.foiz}%)
              </span>
            )}
            {v.korish.tugallandi && (
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-bold text-emerald-300">
                ✓ Ko‘rildi
              </span>
            )}
          </div>
          {video?.holat === 'yopiq' && <span className="text-rose-300 font-bold">Yopiq</span>}
        </div>

        {v.xato && (
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {v.xato}
          </div>
        )}

        <button
          type="button"
          disabled={v.yuklanmoqda || video?.holat === 'yopiq'}
          onClick={() => v.havolaniOl({ userTasdiq: true })}
          className="jda-bosish w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[var(--ilova-accent)] py-2.5 px-4 text-xs font-extrabold text-slate-950 disabled:opacity-40"
        >
          <Ikon nom="play" olcham={14} />
          {v.yuklanmoqda
            ? 'Video tayyorlanmoqda...'
            : video?.holat === 'yopiq'
              ? 'Video yopilgan'
              : v.korish.maxSoniya > 3 && !v.korish.tugallandi
                ? `Davom ettirish (${videoVaqtChiz(v.korish.maxSoniya)} · ${v.korish.foiz}%)`
                : 'Videoni ko‘rish'}
        </button>
      </div>
    )
  }

  const toliqRejim = v.kengEkran || v.cssKengEkran

  return (
    <div
      ref={v.qobiqRef}
      onContextMenu={(e) => {
        e.preventDefault()
        toast('Video nusxalashdan himoyalangan', { id: 'jda-vid-lock', duration: 1500 })
      }}
      style={
        v.cssKengEkran && v.yotqizilganFallback
          ? { position: 'fixed', top: '50%', left: '50%', margin: 0, width: '100dvh', height: '100dvw', paddingLeft: 'env(safe-area-inset-bottom, 0px)', paddingRight: 'env(safe-area-inset-top, 0px)', transform: 'translate(-50%, -50%) rotate(90deg)', zIndex: 98 }
          : undefined
      }
      className={'jda-oq-qolsin ' + (
        v.cssKengEkran
          ? v.yotqizilganFallback
            ? 'bg-black flex flex-col overflow-hidden'
            : 'fixed inset-0 z-[98] bg-black flex flex-col justify-center'
          : v.kengEkran
            ? 'w-full h-full bg-black flex flex-col justify-center'
            : 'rounded-2xl overflow-hidden border border-[var(--ilova-border)] bg-black shadow-xl'
      )}
    >
      <div
        onClick={v.sahnaBosildi}
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse') return
          if (v.manba.manbaTuri === 'r2') v.panelniKorsatVaRejala(false)
        }}
        className={
          toliqRejim
            ? 'relative w-full flex-1 min-h-0 bg-black select-none flex items-center justify-center overflow-hidden'
            : 'relative w-full aspect-video bg-black select-none overflow-hidden'
        }
      >
        {v.manba.manbaTuri === 'r2' ? (
          <video
            ref={v.videoRef}
            src={v.manba.url}
            autoPlay
            playsInline
            preload="metadata"
            controlsList="nodownload nofullscreen noremoteplayback"
            disablePictureInPicture
            onContextMenu={(e) => e.preventDefault()}
            onLoadedMetadata={v.boshlangichSakrabQoy}
            onCanPlay={() => {
              v.setBuferlanmoqda(false)
              v.boshlangichSakrabQoy()
            }}
            onWaiting={() => v.setBuferlanmoqda(true)}
            onPlaying={() => {
              v.setBuferlanmoqda(false)
              v.setPauzada(false)
              v.avtoTiklashUrindiRef.current = false
              v.panelniKorsatVaRejala(false)
            }}
            onSeeking={v.seekBlokla}
            onSeeked={v.seekBlokla}
            onTimeUpdate={v.vaqtYangilandi}
            onPause={() => {
              v.setPauzada(true)
              v.setPanelKorinmoqda(true)
              const el = v.videoRef.current
              if (el && Number.isFinite(el.duration) && el.duration > 0) {
                v.oxirgiHeartbeatMsRef.current = Date.now()
                v.progressYubor({ joriySoniya: el.currentTime, jamiSoniya: el.duration, tugadi: false })
              }
            }}
            onEnded={() => {
              v.setPauzada(true)
              v.setPanelKorinmoqda(true)
              const el = v.videoRef.current
              const jami = el?.duration || video?.davomiylikSoniya || 0
              v.oxirgiHeartbeatMsRef.current = Date.now()
              v.progressYubor({ joriySoniya: jami, jamiSoniya: jami, tugadi: true })
            }}
            onError={() => {
              const el = v.videoRef.current
              const saqlangan = el?.currentTime || vaqtSatriRef.current?.joriyVaqtniOl?.() || v.maxSoniyaRef.current || 0
              if (!v.avtoTiklashUrindiRef.current) {
                v.avtoTiklashUrindiRef.current = true
                toast('Video oqimi yangilanmoqda...', { id: 'jda-vid-reconn', duration: 1800 })
                v.havolaniOl({ saqlanganVaqt: saqlangan })
                return
              }
              v.setXato('Video oqimida uzilish yuz berdi. Qayta ulab ko‘ring.')
            }}
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <>
            <iframe
              src={v.manba.url}
              title={video?.nomi || 'Kurs videosi'}
              allow="autoplay"
              className="w-full h-full border-0"
            />
            <div
              aria-hidden="true"
              onClick={(e) => e.stopPropagation()}
              className="absolute top-0 right-0 z-20 h-14 w-14 bg-transparent"
            />
            {v.qulflanganRejim && (!v.driveFaolBoshlandi || v.driveNofaolToxtadi) && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute inset-0 z-25 flex flex-col items-center justify-center gap-3 jda-oq-qolsin bg-black/75 p-4 text-center"
              >
                <p className="text-xs font-semibold text-slate-200 max-w-xs">
                  {v.driveNofaolToxtadi
                    ? 'Uzoq faolsizlik sabab hisoblagich pauza qilindi. Video ko‘rishni davom ettiring.'
                    : 'Google Drive majburiy nazariy videosini ijro etishni tasdiqlang.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    v.oxirgiFaollikMsRef.current = Date.now()
                    v.setDriveFaolBoshlandi(true)
                    v.setDriveNofaolToxtadi(false)
                  }}
                  className="jda-bosish min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[var(--ilova-accent)] px-4 py-2 text-xs font-extrabold text-slate-950"
                >
                  <Ikon nom="play" olcham={15} />
                  {v.driveNofaolToxtadi ? 'Ko‘rishni davom ettirish' : 'Videoni boshlash'}
                </button>
              </div>
            )}
          </>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-between px-6 opacity-[0.05] overflow-hidden"
        >
          {['chap', 'ong'].map((t, idx) => <span key={idx} className="font-mono text-xs font-medium text-cyan-200 whitespace-nowrap" style={{ transform: 'rotate(-16deg)' }}>{belgi}</span>)}
        </div>

        {v.sakrashBelgi && (
          <div
            key={v.sakrashBelgi.id}
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 z-30 rounded-full jda-oq-qolsin bg-black/85 border border-white/25 px-4 py-2 text-sm font-black text-white shadow-xl ${
              v.sakrashBelgi.tomon === 'chap' ? 'left-8' : 'right-8'
            }`}
          >
            {v.sakrashBelgi.matn}
          </div>
        )}

        {v.manba.manbaTuri === 'r2' && v.buferlanmoqda && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center jda-oq-qolsin bg-black/35">
            <div className="h-11 w-11 rounded-full border-3 border-cyan-400 border-t-transparent animate-spin" />
          </div>
        )}

        {v.manba.manbaTuri !== 'r2' && toliqRejim && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-2 jda-oq-qolsin bg-black/85 px-3 py-2"
          >
            <div className="min-w-0 flex items-center gap-2">
              <span className="truncate text-xs font-extrabold text-white">{video?.nomi || 'Dars videosi'}</span>
              {v.majburiyRejim && (
                <span className="shrink-0 rounded-full bg-amber-500/25 border border-amber-400/40 px-2 py-0.5 text-xs font-bold text-amber-100">
                  {v.korish.tugallandi ? '✓ Ko‘rildi' : `${v.korish.foiz}%`}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {(v.mobilPortret || v.yotqizilganFallback) && (
                <button
                  type="button"
                  onClick={v.yotqizishniAlmashtir}
                  className="jda-bosish min-h-[44px] inline-flex items-center gap-1 rounded-lg jda-oq-qolsin bg-black/80 border border-white/20 px-3 py-1.5 text-xs font-bold text-cyan-200"
                >
                  <Ikon nom="ekranAylantir" olcham={14} />
                  <span>{v.yotqizilganFallback ? 'Tik' : '90°'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={v.toliqEkrandanChiq}
                className="jda-bosish min-h-[44px] inline-flex items-center gap-1 rounded-lg jda-oq-qolsin bg-black/80 border border-white/20 px-3 py-1.5 text-xs font-bold text-white"
              >
                <Ikon nom="yopish" olcham={14} />
                <span>Chiqish</span>
              </button>
            </div>
          </div>
        )}

        {v.manba.manbaTuri === 'r2' && (
          <div
            className={`absolute inset-0 z-20 flex flex-col justify-between transition-opacity duration-200 ${
              v.panelKorinmoqda || v.pauzada ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={toliqRejim ? "flex items-center justify-between gap-2 px-3 pt-2.5 pb-6" : "hidden"}
              style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.85), rgba(0,0,0,0.5) 55%, transparent)' }}
            >
              <div className="min-w-0 flex items-center gap-2">
                <div className="truncate text-xs sm:text-sm font-extrabold text-white">{video?.nomi || 'Dars videosi'}</div>
                {v.majburiyRejim && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-extrabold ${
                      v.korish.tugallandi
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                        : 'bg-amber-500/25 text-amber-100 border border-amber-400/40'
                    }`}
                  >
                    {v.korish.tugallandi ? '✓ Ko‘rildi' : `${v.korish.foiz}%`}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {toliqRejim && (v.mobilPortret || v.yotqizilganFallback) && (
                  <button
                    type="button"
                    onClick={v.yotqizishniAlmashtir}
                    aria-label="Ekran yo‘nalishini aylantirish"
                    className="jda-bosish min-h-[44px] inline-flex items-center gap-1 rounded-lg jda-oq-qolsin bg-black/80 border border-white/20 px-3 py-1.5 text-xs font-bold text-cyan-200"
                  >
                    <Ikon nom="ekranAylantir" olcham={14} />
                    <span>{v.yotqizilganFallback ? 'Tik' : '90°'}</span>
                  </button>
                )}
                {toliqRejim && (
                  <button
                    type="button"
                    onClick={v.toliqEkrandanChiq}
                    aria-label="Katta ekrandan chiqish"
                    className="jda-bosish flex h-11 w-11 items-center justify-center rounded-lg jda-oq-qolsin bg-black/80 border border-white/20 text-white"
                  >
                    <Ikon nom="yopish" olcham={16} />
                  </button>
                )}
              </div>
            </div>

            <div
              onClick={(e) => { if (e.target.closest('button')) e.stopPropagation() }}
              className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center justify-center gap-6 sm:gap-9"
            >
              <button
                type="button"
                onClick={() => v.vaqtniOzgartir(-10)}
                aria-label="10 soniya orqaga"
                className="jda-bosish flex h-12 w-12 flex-col items-center justify-center rounded-full jda-oq-qolsin bg-black/75 border border-white/25 text-white hover:bg-black/90"
              >
                <span className="text-xs font-black leading-none">-10s</span>
              </button>

              <button
                type="button"
                onClick={v.ijroniAlmashtir}
                aria-label={v.pauzada ? 'Ijroni boshlash' : 'Pauza'}
                className="jda-bosish flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border border-emerald-100/80 bg-emerald-300/95 text-slate-950 shadow-[0_4px_24px_#00181199,inset_0_2px_5px_#ffffffaa] hover:bg-emerald-200"
              >
                <Ikon nom={v.pauzada ? 'play' : 'pauza'} olcham={26} />
              </button>

              <button
                type="button"
                onClick={() => v.vaqtniOzgartir(10)}
                aria-label="10 soniya oldinga"
                className="jda-bosish flex h-12 w-12 flex-col items-center justify-center rounded-full jda-oq-qolsin bg-black/75 border border-white/25 text-white hover:bg-black/90"
              >
                <span className="text-xs font-black leading-none">+10s</span>
              </button>
            </div>

          </div>
        )}
      </div>
      {v.manba.manbaTuri === 'r2' && (
        <div className={toliqRejim
          ? 'absolute inset-x-0 bottom-0 z-30 transition-opacity ' + (v.panelKorinmoqda || v.pauzada ? 'opacity-100' : 'opacity-0 pointer-events-none')
          : 'jda-oq-qolsin relative bg-[#071d24]'}>
            <IlovaVideoVaqtSatri
              ref={vaqtSatriRef}
              boshlangichVaqt={video?.korish?.maxSoniya || 0}
              boshlangichJami={video?.korish?.jamiSoniya || video?.davomiylikSoniya || 0}
              videoRef={v.videoRef}
              yotqizilganRef={v.yotqizilganRef}
              maxSoniyaRef={v.maxSoniyaRef}
              oxirgiOgohMsRef={v.oxirgiOgohMsRef}
              skrabQilinmoqdaRef={v.skrabQilinmoqdaRef}
              qulflanganRejim={v.qulflanganRejim}
              aktivQismStartSec={v.aktivQism?.startSec}
              pauzada={v.pauzada}
              ovozsiz={v.ovozsiz}
              ovozDaraja={v.ovozDaraja}
              tezlik={v.tezlik}
              toliqRejim={toliqRejim}
              mobilPortret={v.mobilPortret}
              onIjroAlmashtir={v.ijroniAlmashtir}
              onOvozAlmashtir={() => {
                const el = v.videoRef.current
                if (!el) return
                el.muted = !el.muted
                v.setOvozsiz(el.muted)
                if (!el.muted && el.volume === 0) {
                  el.volume = 1
                  v.setOvozDaraja(1)
                }
              }}
              onTezlikAlmashtir={tezlikniAlmashtir}
              onToliqEkranAlmashtir={v.toliqEkranniAlmashtir}
              onPanelKorsat={v.panelniKorsatVaRejala}
            />
        </div>
      )}

      {v.xato && (
        <div className="flex items-center justify-between gap-2 bg-rose-500/15 border-t border-rose-400/30 px-3 py-2 text-xs text-rose-200">
          <span>{v.xato}</span>
          <button
            type="button"
            onClick={() => v.havolaniOl({ saqlanganVaqt: vaqtSatriRef.current?.joriyVaqtniOl?.() || v.maxSoniyaRef.current })}
            className="min-h-[44px] shrink-0 rounded-lg bg-rose-500/25 border border-rose-400/40 px-3 py-1 font-bold text-rose-100"
          >
            Qayta ulash
          </button>
        </div>
      )}

      {v.manba.manbaTuri === 'r2' && v.aktivQism?.startSec != null && !toliqRejim && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-cyan-500/15 border-t border-cyan-400/30 px-3 py-2 text-xs text-cyan-100">
          <div className="font-semibold">
            {v.aktivQism.nom ? `${v.aktivQism.nom} · ` : 'Usul bo‘limi · '}
            <span className="font-mono text-cyan-300">
              {videoVaqtChiz(v.aktivQism.startSec)}
              {v.aktivQism.endSec ? ` – ${videoVaqtChiz(v.aktivQism.endSec)}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const el = v.videoRef.current
                if (!el) return
                v.qismTugadiRef.current = false
                el.currentTime = v.aktivQism.startSec
                el.play().catch(() => {})
              }}
              className="min-h-[44px] rounded-lg border border-cyan-300/40 bg-cyan-500/20 px-2.5 py-1 font-bold text-cyan-100"
            >
              Qism boshiga
            </button>
            <button
              type="button"
              onClick={() => {
                v.qismTugadiRef.current = true
                v.setAktivQism(null)
                v.videoRef.current?.play?.().catch(() => {})
              }}
              className="min-h-[44px] rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 font-semibold text-slate-200"
            >
              To‘liq video
            </button>
          </div>
        </div>
      )}

      {!toliqRejim && (v.majburiyRejim || v.manba.manbaTuri !== 'r2') && (
        <div className="jda-oq-qolsin flex flex-wrap items-center justify-between gap-2 bg-[#0b2023] px-3 py-2 border-t border-[var(--ilova-border)] text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {v.majburiyRejim && (
              <span
                className={`ml-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  v.korish.tugallandi ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'
                }`}
              >
                {v.korish.tugallandi
                  ? '✓ Ko‘rildi 100%'
                  : v.manba.manbaTuri === 'gdrive'
                    ? `Hisoblagich: ${videoVaqtChiz(v.korish.maxSoniya || 0)} / ${videoVaqtChiz(v.korish.jamiSoniya || 180)} (${v.korish.foiz}%)`
                    : `${v.korish.foiz}% · Oldinga surish yopiq`}
              </span>
            )}
          </div>

          {v.manba.manbaTuri !== 'r2' && (
            <button
              type="button"
              onClick={v.toliqEkranniAlmashtir}
              className="jda-bosish min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-3 py-1 font-extrabold text-cyan-200 hover:bg-cyan-500/25"
            >
              <Ikon nom={v.mobilPortret ? 'ekranAylantir' : 'kengaytirish'} olcham={14} />
              <span>{v.mobilPortret ? 'Yotqizib ko‘rish' : 'Katta ekran (F)'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
