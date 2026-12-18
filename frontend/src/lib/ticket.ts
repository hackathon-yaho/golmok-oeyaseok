import type { GameRef, Reservation } from '../api/types'
import { formatDay, formatTime } from './format'

/** 임시: 입장 유예 30분(R-RSV-09). 서버가 `arrive_by`를 주면 그것을 쓴다. */
const GRACE = 30 * 60_000

/** 지금 예약하면 언제까지 입장해야 하는지. 경기 시작과 지금부터 30분 뒤 가운데 늦은 쪽이다. */
export function arriveIfReserved({ start_at }: GameRef, now: string): string {
  return new Date(Math.max(Date.parse(start_at), Date.parse(now) + GRACE)).toISOString()
}

/** 이 티켓으로 언제까지 입장해야 하는지. 서버가 주지 않으면 경기 시작으로 본다. */
export function arriveBy({ arrive_by, game }: Reservation): string {
  return arrive_by ?? game.start_at
}

/** 입장해야 하는 때가 지났는지. 사장님이 노쇼로 처리하기 전이면 아직 입장할 수 있다. */
export function isLate(ticket: Reservation, now: string): boolean {
  return ticket.status === 'reserved' && Date.parse(now) > Date.parse(arriveBy(ticket))
}

/** 티켓에 크게 쓰는 때. 예: 4월 3일 18:30까지 */
export function ticketTime(ticket: Reservation, now: string): string {
  if (ticket.status !== 'reserved') return '입장했어요'
  if (isLate(ticket, now)) return '입장 시간이 지났어요'
  return `${formatDay(arriveBy(ticket))} ${formatTime(arriveBy(ticket))}까지`
}
