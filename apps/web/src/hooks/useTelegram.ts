'use client'

import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useActiveWalletClient } from '@/hooks/useActiveWalletClient'
import { authedFetch } from '@/lib/playerAuth'

export type TelegramStatus = 'none' | 'linked' | 'verified'

export interface TelegramState {
  /** False until the server has a bot configured: the app then just links to the group. */
  enabled: boolean
  status: TelegramStatus
  /** The player's own on-chain record, once it has landed. */
  tx_hash: string | null
}

/**
 * Telegram verification: link the player's Telegram account through the bot, then check
 * that the account is really in the group. Verified players get a record their own wallet
 * sends on-chain (picked up by the outbox sender, not here).
 */
export function useTelegram(wallet: string | undefined) {
  const queryClient = useQueryClient()
  const walletClient = useActiveWalletClient()
  const key = ['telegram', wallet?.toLowerCase() ?? 'anon']

  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<TelegramState> => {
      const res = await authedFetch(`/players/${wallet}/telegram`, { method: 'GET' }, wallet!, walletClient)
      if (!res.ok) throw new Error('Could not load Telegram status')
      return res.json()
    },
    enabled: !!wallet,
    staleTime: 30_000,
    // While the player is mid-way (linked, not yet in the group), keep checking.
    refetchInterval: (q) => (q.state.data?.status === 'linked' ? 8_000 : false),
  })

  /** Starts verification and returns the one-time link into the bot. */
  const start = useCallback(async (): Promise<string | null> => {
    if (!wallet) throw new Error('Sign in first')
    const res = await authedFetch(`/players/${wallet}/telegram/link`, { method: 'POST' }, wallet, walletClient)
    const json = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error((json as { error?: string }).error ?? 'Could not start Telegram verification')
    await queryClient.invalidateQueries({ queryKey: key })
    return (json as { deep_link?: string }).deep_link ?? null
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallet, walletClient, queryClient])

  /** "I have joined": asks the server to check the group. */
  const check = useCallback(async (): Promise<TelegramStatus> => {
    if (!wallet) throw new Error('Sign in first')
    const res = await authedFetch(`/players/${wallet}/telegram/verify`, { method: 'POST' }, wallet, walletClient)
    const json = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error((json as { error?: string }).error ?? 'Could not check Telegram')
    await queryClient.invalidateQueries({ queryKey: key })
    const status = (json as TelegramState).status
    // Verified: the on-chain record is now waiting for the player's own wallet to send.
    if (status === 'verified') window.dispatchEvent(new Event('valor:outbox'))
    return status
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallet, walletClient, queryClient])

  return { state: query.data ?? null, loading: query.isLoading, start, check }
}
