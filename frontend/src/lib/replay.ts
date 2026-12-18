import { useSyncExternalStore } from 'react'
import type { Inning, TalkMessage, TalkRoom } from '../api/types'

/** 이닝 펼침 간격(R-LIVE-01). 한 회를 초와 말로 나누어 하나씩 펼친다. */
const HALF_SECONDS = 4
/** 연장까지 다 펼치고도 남는 시간. 여기서 멈춘다. */
const MAX_SECONDS = 120
const STORAGE_KEY = 'golmok-replay'

/*
 * 경기를 얼마나 펼쳤는지. 시각이 아니라 본 시간이라 점수를 보이는 화면이 있을 때만 흐른다.
 * 홈, 오픈톡 목록, 방이 같은 값을 쓰므로 어디서 보든 같은 회다.
 */
let seconds = Number(sessionStorage.getItem(STORAGE_KEY) ?? 0)
let timer: ReturnType<typeof setInterval> | undefined
const listeners = new Set<() => void>()

function set(value: number) {
  seconds = value
  sessionStorage.setItem(STORAGE_KEY, String(value))
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  timer ??= setInterval(() => seconds < MAX_SECONDS && set(seconds + 1), 1000)
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    clearInterval(timer)
    timer = undefined
  }
}

const notPlaying = () => () => undefined

/** 경기 진행 중 장면을 떠나면 다음에 처음부터 펼친다. */
export function restartReplay() {
  if (seconds > 0) set(0)
}

type Half = 'top' | 'bottom'

const halfIndex = (number: number, half: Half) => (number - 1) * 2 + (half === 'bottom' ? 1 : 0)

export function halfLabel(number: number, half: Half): string {
  return `${number}회${half === 'top' ? '초' : '말'}`
}

export interface Reveal {
  /** 지금 펼친 회. 이닝별 점수가 없거나 경기 중이 아니면 null */
  now: { number: number; half: Half } | null
  /** 지금 몇 회인지. 경기 중이 아니면 null */
  label: string | null
  score: { home: number; away: number } | null
  /** 펼친 회까지의 점수. 아직이면 null */
  innings: { number: number; away: number | null; home: number | null }[] | null
  /** 펼친 회까지의 글만 고른다. 미리 넣은 반응은 그 회 안에서 하나씩 올라온다. */
  shown: (messages: TalkMessage[]) => TalkMessage[]
}

/** 점수는 서버가 주고, 한 회씩 펼치는 것은 화면이 한다. */
export function useReveal(room: TalkRoom): Reveal {
  // 서버는 이닝별 점수가 없으면 빈 목록을 준다.
  const source = room.innings?.length ? room.innings : null
  const isPlaying = room.status === 'playing' && source !== null
  const watched = useSyncExternalStore(
    isPlaying ? subscribe : notPlaying,
    () => (isPlaying ? seconds : 0),
  )
  if (!source || room.status === 'before') {
    return { now: null, label: room.inning, score: room.score, innings: null, shown: (messages) => messages }
  }

  const last = lastHalf(source)
  const step = isPlaying ? Math.min(last, Math.floor(watched / HALF_SECONDS)) : last
  const innings = source.map(({ number, away, home }) => ({
    number,
    away: halfIndex(number, 'top') <= step ? away : null,
    home: halfIndex(number, 'bottom') <= step ? home : null,
  }))
  const sum = (side: 'away' | 'home') => innings.reduce((total, inning) => total + (inning[side] ?? 0), 0)
  const now = { number: Math.floor(step / 2) + 1, half: step % 2 === 0 ? 'top' : 'bottom' } as const

  return {
    now: isPlaying ? now : null,
    label: isPlaying ? halfLabel(now.number, now.half) : null,
    score: { home: sum('home'), away: sum('away') },
    innings,
    shown: (messages) => {
      let order = 0
      return messages.filter(({ number, half, is_mine }) => {
        if (number === null || half === null) return true
        const at = halfIndex(number, half)
        if (at !== step || is_mine) return at <= step
        return order++ <= watched - step * HALF_SECONDS || !isPlaying
      })
    },
  }
}

/** 이긴 홈팀은 마지막 말 공격을 하지 않는다. */
function lastHalf(innings: Inning[]): number {
  const { number, home } = innings[innings.length - 1]
  return halfIndex(number, home === null ? 'top' : 'bottom')
}
