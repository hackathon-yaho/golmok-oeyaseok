import { useSyncExternalStore } from 'react'
import { useDemo, useGames, useShopBoard } from '../api/queries'
import type { GameRef } from '../api/types'

const STORAGE_KEY = 'golmok-game'
const listeners = new Set<() => void>()

/** 홈, 예약, 오픈톡이 함께 볼 경기를 고른다. 비우면 재생 경기로 돌아간다. */
export function pickGame(gameId?: string) {
  if (gameId) sessionStorage.setItem(STORAGE_KEY, gameId)
  else sessionStorage.removeItem(STORAGE_KEY)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** 지금 고른 경기의 id. 고르지 않았거나 이미 지난 경기면 재생 경기다. 시연을 열기 전에는 빈 값이다. */
export function useSelectedId(): string {
  const { data: demo } = useDemo()
  const { data: games } = useGames()
  const picked = useSyncExternalStore(subscribe, () => sessionStorage.getItem(STORAGE_KEY))
  return games?.find(({ id }) => id === picked)?.id ?? demo?.replay_game.id ?? ''
}

export function useSelectedGame(): GameRef | undefined {
  return useShopBoard(useSelectedId()).data?.game
}
