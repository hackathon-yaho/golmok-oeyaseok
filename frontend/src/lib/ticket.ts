import type { Reservation } from '../api/types'
import { formatDay, formatTime } from './format'

/** 입장해야 하는 때가 지났는지. 사장님이 노쇼로 처리하기 전이면 아직 입장할 수 있다. */
export function isLate(ticket: Reservation, now: string): boolean {
  return ticket.status === 'reserved' && Date.parse(now) >= Date.parse(ticket.arrive_by)
}

/** 티켓에 크게 쓰는 때. 예: 4월 3일 18:30까지 */
export function ticketTime(ticket: Reservation, now: string): string {
  if (ticket.status !== 'reserved') return '입장했어요'
  if (isLate(ticket, now)) return '입장 시간이 지났어요'
  return `${formatDay(ticket.arrive_by)} ${formatTime(ticket.arrive_by)}까지`
}
