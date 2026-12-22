'use client'

import Ikon from '@/components/Ikon'

export function IlovaAuthQrTab({ hideQr, qrYuklanmoqda, qrRasmUrl, qrQolganSoniya, qrKod, xato, qrBoshla }) {
  if (hideQr) return null
  return (
    <div className="space-y-3.5 text-center">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-white">
          <Ikon nom="skaner" olcham={16} className="text-cyan-300" />
          <span>QR kod orqali kirish</span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          Telefonda JDA Kimyo ilovasini oching. Yuqoridagi <Ikon nom="skaner" olcham={16} className="inline-block align-middle" /> skanerni bosing. QR kodni skanerlang yoki uning ostidagi 6 xonali kodni kiriting.
        </p>
      </div>

      {qrYuklanmoqda ? (
        <div className="mx-auto flex h-48 w-48 items-center justify-center rounded-2xl border border-[var(--ilova-border)] bg-white/5">
          <div className="h-7 w-7 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
        </div>
      ) : qrRasmUrl && qrQolganSoniya > 0 ? (
        <div className="space-y-3">
          <div className="mx-auto inline-block rounded-2xl bg-white p-2.5 shadow-xl">
            <img src={qrRasmUrl} alt="Kirish QR kodi" className="h-44 w-44 block" />
          </div>
          {qrKod && (
            <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-2">
              <div className="text-xs uppercase tracking-wider text-cyan-200">
                6 xonali tezkor kod ({Math.floor(qrQolganSoniya / 60)}:{String(qrQolganSoniya % 60).padStart(2, '0')})
              </div>
              <div className="font-mono text-xl font-extrabold tracking-[0.28em] text-white mt-0.5">
                {qrKod.slice(0, 3)} {qrKod.slice(3)}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] p-5 space-y-3">
          <p className="text-xs text-slate-300">{xato ? 'QR kod yuklanmadi.' : 'QR kod muddati tugadi.'}</p>
          <button
            type="button"
            onClick={qrBoshla}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--ilova-accent)] px-4 py-2.5 text-xs font-extrabold text-slate-950"
          >
            <Ikon nom="yangilash" olcham={14} /> Yangi QR kod olish
          </button>
        </div>
      )}

      {qrRasmUrl && qrQolganSoniya > 0 && (
        <button
          type="button"
          onClick={qrBoshla}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-slate-300 hover:text-cyan-300"
        >
          <Ikon nom="yangilash" olcham={13} /> QR kodni yangilash
        </button>
      )}
    </div>
  )
}

export function IlovaAuthTelegramTab({ tgUrl, tgQrUrl, yuklanmoqda, tgBoshla, onBekor }) {
  return (
    <div className="space-y-3 text-center">
      {!tgUrl ? (
        <button
          type="button"
          onClick={tgBoshla}
          disabled={yuklanmoqda}
          className="jda-bosish jda-oq-qolsin w-full min-h-[50px] flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-800 to-teal-700 hover:brightness-110 py-3 px-4 text-sm font-extrabold text-white shadow-lg transition-all disabled:opacity-50"
        >
          <Ikon nom="telegram" olcham={20} />
          {yuklanmoqda ? 'Telegram ochilmoqda...' : 'Telegram orqali kirish'}
        </button>
      ) : (
        <div className="space-y-3 rounded-2xl border border-sky-400/35 bg-sky-500/12 p-4">
          {tgQrUrl && (
            <div className="mx-auto inline-block rounded-xl bg-white p-2 shadow">
              <img src={tgQrUrl} alt="Telegram QR" className="h-32 w-32 block" />
            </div>
          )}
          <p className="text-xs text-sky-300 font-semibold leading-relaxed">
            Botda «Boshlash»ni, so‘ngra «✅ Kirishga ruxsat berish» tugmasini bosing va aynan shu oynaga qayting.
          </p>
          <a
            href={tgUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="jda-oq-qolsin inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-sky-500 py-3 text-xs font-extrabold text-white"
          >
            Telegramni qayta ochish
          </a>
          <button
            type="button"
            onClick={onBekor}
            className="min-h-[44px] px-4 text-xs text-zinc-400 underline"
          >
            Bekor qilish
          </button>
        </div>
      )}
    </div>
  )
}

export function IlovaAuthEmailTab({ otpToken, otpEmail, setOtpEmail, otpKod, setOtpKod, yuklanmoqda, emailKodYubor, emailKodTekshir, onQayta }) {
  if (!otpToken) {
    return (
      <form onSubmit={emailKodYubor} className="space-y-3">
        <p className="text-xs text-slate-300">
          Parol esingizda bo‘lmasa yoki Google bilan kirgan bo‘lsangiz, pochtangizga 6 xonali kod yuboramiz.
        </p>
        <input
          type="email"
          required
          value={otpEmail}
          onChange={(e) => setOtpEmail(e.target.value)}
          aria-label="Elektron pochta manzili" autoComplete="email" placeholder="Elektron pochta manzili"
          className="w-full min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          disabled={yuklanmoqda}
          className="w-full min-h-[44px] rounded-xl bg-[var(--ilova-accent)] py-3 text-sm font-bold text-slate-950 disabled:opacity-50"
        >
          {yuklanmoqda ? 'Yuborilmoqda...' : '6 xonali kod yuborish'}
        </button>
      </form>
    )
  }

  return (
    <form onSubmit={emailKodTekshir} className="space-y-3">
      <p className="text-xs text-emerald-300">
        <strong>{otpEmail}</strong> manziliga 6 xonali kod yuborildi:
      </p>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        value={otpKod}
        onChange={(e) => setOtpKod(e.target.value.replace(/\D/g, ''))}
        aria-label="Olti xonali kod" autoComplete="one-time-code" placeholder="123456"
        className="w-full min-h-[44px] rounded-xl border border-cyan-400/50 bg-[var(--ilova-bg)] px-3.5 py-2.5 text-center text-[20px] font-extrabold tracking-[0.4em] text-cyan-300 outline-none"
      />
      <button
        type="submit"
        disabled={yuklanmoqda}
        className="w-full min-h-[44px] rounded-xl bg-[var(--ilova-accent)] py-3 text-sm font-bold text-slate-950 disabled:opacity-50"
      >
        {yuklanmoqda ? 'Tekshirilmoqda...' : 'Tasdiqlash va kirish'}
      </button>
      <button type="button" onClick={onQayta} className="w-full min-h-[44px] text-xs text-slate-300 underline">
        Boshqa pochta manzilini kiritish
      </button>
    </form>
  )
}
