import type { ReservationStatus } from '../api/types'

export const GUEST_STATUS: Record<ReservationStatus, string> = {
  reserved: '예약됨',
  seated: '앉음',
  paid: '결제함',
  canceled: '취소함',
  no_show: '노쇼',
}
