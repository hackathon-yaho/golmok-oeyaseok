import { useSyncExternalStore } from 'react'
import { useDemo, useGames, useShopBoard } from '../api/queries'
import type { Game, GameRef, Side } from '../api/types'

const GAME_KEY = 'golmok-game'
const PLAN_KEY = 'golmok-plan'
const listeners = new Set<() => void>()

function write(key: string, value: string | undefined) {
  if (value === undefined) sessionStorage.removeItem(key)
  else sessionStorage.setItem(key, value)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** 예약하기 전에 정하는 것. 어느 경기를 몇 명이 어느 팀을 응원하며 볼지다. */
export interface Plan {
  gameId: string
  party: number
  side: Side
}

/** 마지막으로 정한 것. 다른 경기의 것이어도 인원은 다음에 먼저 골라 둔다. */
export function readPlan(): Plan | undefined {
  const saved = sessionStorage.getItem(PLAN_KEY)
  return saved ? (JSON.parse(saved) as Plan) : undefined
}

export const savePlan = (plan: Plan) => write(PLAN_KEY, JSON.stringify(plan))
export const forgetPlan = () => write(PLAN_KEY, undefined)

/** 이 경기를 볼 인원과 응원팀. 아직 정하지 않았으면 없다. */
export function usePlan(gameId: string): Plan | undefined {
  const saved = useSyncExternalStore(subscribe, () => sessionStorage.getItem(PLAN_KEY))
  const plan = saved ? (JSON.parse(saved) as Plan) : undefined
  return plan?.gameId === gameId ? plan : undefined
}

/** 홈, 예약, 커뮤니티가 함께 볼 경기를 고른다. 비우면 기본 경기로 돌아간다. 경기가 바뀌면 인원과 응원팀을 다시 정한다. */
export function pickGame(gameId?: string) {
  const plan = readPlan()
  if (plan && gameId && gameId !== plan.gameId) savePlan({ ...plan, gameId: '' })
  write(GAME_KEY, gameId)
}

/** 예약을 받는 경기인지 */
export const isBookable = ({ is_open, is_replay }: Game) => is_open ?? is_replay

/**
 * 지금 고른 경기의 id. 고르지 않았거나 이미 지난 경기면, 예약을 받는 경기 가운데 가장 가까운 것이다.
 * 재생 경기가 시작한 뒤에는 그 경기를 본다. 시연을 열기 전에는 빈 값이다.
 */
export function useSelectedId(): string {
  const { data: demo } = useDemo()
  const { data: games } = useGames()
  const picked = useSyncExternalStore(subscribe, () => sessionStorage.getItem(GAME_KEY))
  const isBefore = demo && demo.scene !== 'in_game' && demo.scene !== 'next_day'
  return (
    games?.find(({ id }) => id === picked)?.id ??
    (isBefore ? games?.find(isBookable)?.id : undefined) ??
    demo?.replay_game.id ??
    ''
  )
}

export function useSelectedGame(): GameRef | undefined {
  return useShopBoard(useSelectedId()).data?.game
}
