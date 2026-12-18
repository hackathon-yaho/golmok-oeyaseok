import type { GameRef, ReservableShop } from '../api/types'

/** 시연 시계로 경기가 시작했는지. 시작한 뒤에는 응원팀을 함께 보인다. */
export function isStarted({ start_at }: Pick<GameRef, 'start_at'>, now: string): boolean {
  return Date.parse(now) >= Date.parse(start_at)
}

/** 사장님이 자리를 내놓은 가게 */
export function registeredShops(shops: ReservableShop[]): ReservableShop[] {
  return shops.filter(({ offered_seats }) => offered_seats.some(({ count }) => count > 0))
}

export function openCount({ open_seats }: ReservableShop): number {
  return open_seats.reduce((sum, { count }) => sum + count, 0)
}

/** 사장님이 내놓은 자리마다 남은 수 */
export function seatOptions({ offered_seats, open_seats }: ReservableShop): { size: number; open: number }[] {
  return offered_seats
    .filter(({ count }) => count > 0)
    .map(({ size }) => ({
      size,
      open: open_seats.find((seat) => seat.size === size)?.count ?? 0,
    }))
}

/** 두 팀의 팬이 얼마나 모였는지(명) */
export function fansOf(shops: ReservableShop[]): { home: number; away: number } {
  const count = (side: 'home' | 'away') =>
    shops.filter((shop) => shop.side === side).reduce((sum, { seated }) => sum + seated, 0)
  return { home: count('home'), away: count('away') }
}
