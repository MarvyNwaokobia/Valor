'use client'

import { useEffect, useState } from 'react'
import { useResolvedAuth } from '@/hooks/useResolvedAuth'
import { useTelegram } from '@/hooks/useTelegram'
import { TELEGRAM_URL } from '@/lib/constants'

const ICON = 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z'

const BOX = { background: 'rgba(42,171,238,0.07)', borderColor: 'rgba(42,171,238,0.3)' }

/**
 * The Telegram row on Profile. With verification switched on it walks the player through
 * proving they are really in the group (the bot ties their Telegram account to their
 * wallet, the server checks the group), and a verified player's join is recorded on-chain
 * from their own wallet. Without it, it is the plain link to the group it always was.
 */
export default function TelegramRow() {
  const { address } = useResolvedAuth()
  const tg = useTelegram(address)
  const [link, setLink] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const status = tg.state?.status ?? 'none'

  // Coming back from Telegram: check straight away instead of waiting for the next poll.
  useEffect(() => {
    if (status !== 'linked') return
    const onVisible = () => { if (document.visibilityState === 'visible') void tg.check().catch(() => {}) }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => { document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('focus', onVisible) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  async function run(fn: () => Promise<unknown>) {
    setBusy(true); setError('')
    try { await fn() } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong') } finally { setBusy(false) }
  }

  const header = (title: string, hint: string) => (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="#2AABEE" aria-hidden><path d={ICON} /></svg>
        <span className="font-bold text-white text-sm">{title}</span>
      </div>
      <span className="text-[9px] uppercase tracking-widest font-bold" style={{ color: 'rgba(42,171,238,0.75)' }}>{hint}</span>
    </div>
  )

  // Verification is off (or still loading): the plain group link.
  if (!tg.state?.enabled) {
    return (
      <a href={TELEGRAM_URL} target="_blank" rel="noreferrer noopener"
        className="flex items-center justify-between px-4 py-3 rounded-xl border transition-colors hover:border-sky-500/50" style={BOX}>
        <div className="flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="#2AABEE" aria-hidden><path d={ICON} /></svg>
          <span className="font-bold text-white text-sm">Join the Telegram</span>
        </div>
        <span className="text-[9px] uppercase tracking-widest font-bold" style={{ color: 'rgba(42,171,238,0.75)' }}>News · Seasons · Support</span>
      </a>
    )
  }

  if (status === 'verified') {
    return (
      <div className="px-4 py-3 rounded-xl border flex flex-col gap-1" style={BOX}>
        {header('Telegram verified', 'In the group')}
        <p className="text-[11px] text-slate-400">
          {tg.state.tx_hash
            ? <>Recorded on-chain from your wallet. <a className="underline" href={`https://celoscan.io/tx/${tg.state.tx_hash}`} target="_blank" rel="noreferrer noopener">View</a></>
            : 'Your join is being recorded on-chain from your wallet.'}
        </p>
      </div>
    )
  }

  return (
    <div className="px-4 py-3 rounded-xl border flex flex-col gap-2" style={BOX}>
      {header('Verify on Telegram', 'News · Seasons · Support')}
      {status === 'none' && !link && (
        <button disabled={busy} onClick={() => run(async () => setLink(await tg.start()))}
          className="py-2 rounded-lg text-xs font-black text-black disabled:opacity-50" style={{ background: '#2AABEE' }}>
          {busy ? '…' : 'Verify my Telegram'}
        </button>
      )}
      {status === 'none' && link && (
        <>
          <p className="text-[11px] text-slate-400">Open the bot, press <b>Start</b>, then join the group.</p>
          <a href={link} target="_blank" rel="noreferrer noopener"
            className="py-2 rounded-lg text-xs font-black text-black text-center" style={{ background: '#2AABEE' }}>
            Open Telegram
          </a>
        </>
      )}
      {status === 'linked' && (
        <>
          <p className="text-[11px] text-slate-400">Account linked. Join the group, then check.</p>
          <div className="flex gap-2">
            <a href={TELEGRAM_URL} target="_blank" rel="noreferrer noopener"
              className="flex-1 py-2 rounded-lg text-xs font-black text-black text-center" style={{ background: '#2AABEE' }}>
              Join the group
            </a>
            <button disabled={busy} onClick={() => run(tg.check)}
              className="px-4 py-2 rounded-lg text-xs font-bold text-slate-200 border border-white/10 disabled:opacity-50">
              {busy ? '…' : 'Check'}
            </button>
          </div>
        </>
      )}
      {error && <p className="text-[11px] text-red-400">{error}</p>}
    </div>
  )
}
