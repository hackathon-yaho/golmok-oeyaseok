import type { GameRef, Range, Side } from '../api/types'

/** 날짜와 시각은 서버가 준 값만 보인다. 기기의 시각과 시간대를 쓰지 않는다. */
function formatter(options: Intl.DateTimeFormatOptions) {
  const format = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', ...options })
  return (iso: string) => format.format(new Date(iso))
}

const DATE = { month: 'long', day: 'numeric', weekday: 'short' } as const
const TIME = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const

export const formatDateTime = formatter({ ...DATE, ...TIME })
export const formatDate = formatter(DATE)
export const formatTime = formatter(TIME)

const number = new Intl.NumberFormat('ko-KR')

export function formatNumber(value: number): string {
  return number.format(value)
}

export function formatWon(value: number): string {
  return `${number.format(value)}원`
}

/** `2026-04`를 `4월`로 */
export function formatMonth(month: string): string {
  return `${Number(month.slice(5, 7))}월`
}

export function teamOf(game: Pick<GameRef, 'home' | 'away'>, side: Side): string {
  return side === 'home' ? game.home : game.away
}

/** 서버가 정해 준 범위 안에서 고를 수 있는 일행 수 */
export function peopleOptions({ min, max }: Range): { value: number; label: string }[] {
  return Array.from({ length: max - min + 1 }, (_, i) => ({
    value: min + i,
    label: `${min + i}명`,
  }))
}
