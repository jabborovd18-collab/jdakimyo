'use client'

export default function VideoDriveRoyxatBloki({
  manbaTuri,
  konfig,
  driveHavola,
  setDriveHavola,
  drivePapkaOlish,
  driveQidirmoqda,
  yuklanmoqda,
  driveDanR2ga,
  driveRoyxat,
  nomi,
  setNomi,
  setDavomiylikSoniya,
  setHajmBayt,
}) {
  return (
    <div className="space-y-2 pt-2 border-t border-white/10">
      <label className="block text-[11px] font-semibold text-[var(--v3-xira)]">
        5 TB Google Drive havolasi yoki File ID {manbaTuri === 'r2' ? '(ixtiyoriy arxiv / R2 ga tortish)' : '(majburiy)'}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={driveHavola}
          onChange={(e) => setDriveHavola(e.target.value)}
          placeholder="https://drive.google.com/file/d/.../view yoki File ID"
          className="v3-kirish flex-1 min-w-[200px] text-xs font-mono"
        />
        {konfig?.driveTayyor && (
          <button type="button" onClick={drivePapkaOlish} disabled={driveQidirmoqda} className="v3-tugma text-xs py-1.5 px-3">
            {driveQidirmoqda ? 'Olinmoqda...' : 'Drive papkani ko‘rish'}
          </button>
        )}
        {manbaTuri === 'r2' && konfig?.r2Tayyor && konfig?.driveTayyor && (
          <button
            type="button"
            disabled={yuklanmoqda}
            onClick={() => driveDanR2ga()}
            className="v3-tugma text-xs py-1.5 px-3 border-cyan-500/40 text-cyan-200"
          >
            Drive → R2 ga ko‘chirish
          </button>
        )}
      </div>

      {driveRoyxat.length > 0 && (
        <div className="max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-[var(--v3-fon)] divide-y divide-white/5">
          {driveRoyxat.map((f) => (
            <div key={f.id} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="truncate text-[var(--v3-matn)] font-medium">{f.nomi}</div>
                <div className="text-xs text-[var(--v3-xira)]">{(f.hajmBayt / 1024 / 1024).toFixed(1)} MB</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setDriveHavola(f.id)
                    if (!nomi.trim()) setNomi(f.nomi.replace(/\.[^.]+$/, ''))
                    if (f.davomiylikSoniya) setDavomiylikSoniya(f.davomiylikSoniya)
                    setHajmBayt(f.hajmBayt)
                  }}
                  className="v3-tugma text-xs py-1 px-2"
                >
                  Tanlash
                </button>
                {konfig?.r2Tayyor && (
                  <button type="button" onClick={() => driveDanR2ga(f.id)} className="v3-tugma text-xs py-1 px-2 text-cyan-200">
                    R2 ga
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
