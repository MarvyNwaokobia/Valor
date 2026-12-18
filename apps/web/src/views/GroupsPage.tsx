'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useResolvedAuth } from '@/hooks/useResolvedAuth'
import { useGroupList, useMyGroup } from '@/hooks/useGroups'
import { GroupCrest, groupHue } from '@/components/groups/GroupBadge'

/**
 * Every group, ranked by this season's group score (its members' waves completed,
 * added up) — and, since this is the one page that lists every group, the one
 * place a player browses and joins/leaves one. Profile only ever links here now;
 * it no longer stamps the full list on the page itself.
 */
export default function GroupsPage() {
  const { address } = useResolvedAuth()
  const list = useGroupList()
  const mine = useMyGroup(address)
  const groups = list.data ?? []
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function join(slug: string) {
    setBusy(slug); setError('')
    try { await mine.join(slug) } catch (e) { setError(e instanceof Error ? e.message : 'Could not join') } finally { setBusy(null) }
  }
  async function leave() {
    setBusy('leave'); setError('')
    try { await mine.leave() } catch (e) { setError(e instanceof Error ? e.message : 'Could not leave') } finally { setBusy(null) }
  }

  return (
    <div className="max-w-md mx-auto px-5 pt-10 pb-12">
      <div className="text-center mb-7">
        <p className="text-[10px] uppercase tracking-[0.3em] font-bold text-slate-500 mb-2">This season</p>
        <h1 className="font-display font-black text-white text-4xl leading-none">Groups</h1>
        <p className="text-slate-500 text-xs mt-3">Universities and communities playing Valor. A group&apos;s score is every member&apos;s waves completed this season, added up.</p>
      </div>

      {mine.locked && !mine.group && (
        <p className="text-center text-[11px] text-amber-400/80 mb-5 px-3">
          Heads up: while <b>{mine.locked.season}</b> is running, joining a group locks you to it
          {mine.locked.ends_at ? ` until it ends on ${new Date(mine.locked.ends_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ' until it ends'}.
        </p>
      )}

      {list.isLoading ? (
        <div className="flex flex-col gap-2" aria-busy>
          {[0, 1, 2].map((i) => <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: 'rgba(255,255,255,0.04)' }} />)}
        </div>
      ) : groups.length === 0 ? (
        <p className="text-center text-slate-500 text-sm">No groups yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {groups.map((g, i) => {
            const hue = groupHue(g.slug)
            const isMine = mine.group?.slug === g.slug
            return (
              <div key={g.slug} className="flex items-center gap-3 px-3 py-3 rounded-xl transition-colors"
                style={{
                  background: isMine ? 'rgba(234,179,8,0.08)' : 'rgba(255,255,255,0.025)',
                  boxShadow: `inset 0 0 0 1px ${isMine ? 'rgba(234,179,8,0.45)' : 'rgba(255,255,255,0.06)'}`,
                }}>
                <span className="w-6 text-center font-display font-black text-sm text-slate-500 tabular-nums">{i + 1}</span>
                <GroupCrest slug={g.slug} name={g.name} size={30} />
                <Link href={`/groups/${g.slug}`} className="flex-1 min-w-0 hover:opacity-80 transition-opacity">
                  <p className="truncate text-white text-sm font-bold">
                    {g.name}
                    {isMine && (
                      <span className="ml-2 align-middle text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded"
                            style={{ background: '#eab308', color: '#0a0a0f' }}>yours</span>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {g.members.toLocaleString()} {g.members === 1 ? 'member' : 'members'}
                    {g.playing ? ` · ${g.playing.toLocaleString()} playing` : ''}
                  </p>
                </Link>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <div className="text-right">
                    <p className="font-display font-black text-lg leading-none tabular-nums" style={{ color: `hsl(${hue} 85% 68%)` }}>{(g.score ?? 0).toLocaleString()}</p>
                    <p className="text-[9px] uppercase tracking-widest text-slate-600 mt-0.5">score</p>
                  </div>
                  {isMine && mine.locked ? (
                    <span className="text-[9px] text-slate-500">Locked for {mine.locked.season}</span>
                  ) : isMine ? (
                    <button onClick={leave} disabled={busy !== null}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-slate-300 border border-white/10 disabled:opacity-40">
                      {busy === 'leave' ? '…' : 'Leave'}
                    </button>
                  ) : mine.group ? (
                    <span className="text-[9px] text-slate-600">Leave {mine.group.name} first</span>
                  ) : (
                    <button onClick={() => join(g.slug)} disabled={busy !== null || mine.loading}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-black text-black disabled:opacity-40" style={{ background: '#eab308' }}>
                      {busy === g.slug ? '…' : 'Join'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {error && <p className="text-center text-[11px] text-red-400 mt-3">{error}</p>}
    </div>
  )
}
