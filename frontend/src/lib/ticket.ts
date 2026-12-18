import type { Reservation } from '../api/types'

/** 티켓에 한 줄로 쓰는 지금 상황 */
export function ticketLine({ status, seat_size }: Reservation): string {
  return `${seat_size}인석, ${status === 'reserved' ? '예약됨' : '입장했어요'}`
}
