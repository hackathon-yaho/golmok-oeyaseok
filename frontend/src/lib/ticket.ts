import type { GameRef, Reservation } from '../api/types'
import { formatTime } from './format'

/** 임시: 경기 시작 5분 뒤(결정 2026-12-19). 서버가 `arrive_by`를 주면 그것을 쓴다. */
const ARRIVE_WITHIN = 5 * 60_000

/** 예약한 손님이 언제까지 와야 하는지 */
export function arriveBy({ arrive_by, game }: { arrive_by?: string; game: GameRef }): string {
  return arrive_by ?? new Date(Date.parse(game.start_at) + ARRIVE_WITHIN).toISOString()
}

/** 올 시각이 지났는지. 서버가 곧 취소하므로 그 사이에만 보인다. */
export function isLate(ticket: Reservation, now: string): boolean {
  return ticket.status === 'reserved' && Date.parse(now) > Date.parse(arriveBy(ticket))
}

/** 티켓에 한 줄로 쓰는 지금 상황 */
export function ticketLine(ticket: Reservation, now: string): string {
  if (ticket.status !== 'reserved') return '입장했어요'
  if (isLate(ticket, now)) return '입장 시간이 지났어요'
  return `${ticket.seat_size}인석, ${formatTime(arriveBy(ticket))}까지 입장`
}
