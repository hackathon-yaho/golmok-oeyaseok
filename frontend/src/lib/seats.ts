import type { GameRef, ReservableShop } from '../api/types'

/** 시연 시계로 경기가 시작했는지. 예약은 그때 끝난다. */
export function isStarted({ start_at }: Pick<GameRef, 'start_at'>, now: string): boolean {
  return Date.parse(now) >= Date.parse(start_at)
}

/** 사장님이 자리를 내놓은 가게. 서버가 내놓은 수를 주지 않으면 빈자리가 있는 가게만 본다. */
export function registeredShops(shops: ReservableShop[]): ReservableShop[] {
  return shops.filter((shop) => (shop.offered_seats ?? shop.open_seats).some(({ count }) => count > 0))
}

/** 경기를 함께 보는 가게. 자리가 다 찬 가게가 빠지지 않게, 내놓은 수를 모르면 모두 보인다. */
export function cheeringShops(shops: ReservableShop[]): ReservableShop[] {
  return shops.some(({ offered_seats }) => offered_seats) ? registeredShops(shops) : shops
}

export function openCount({ open_seats }: ReservableShop): number {
  return open_seats.reduce((sum, { count }) => sum + count, 0)
}

/** 사장님이 내놓은 자리마다 남은 수 */
export function seatOptions(shop: ReservableShop): { size: number; open: number }[] {
  return (shop.offered_seats ?? shop.open_seats)
    .filter(({ count }) => count > 0)
    .map(({ size }) => ({
      size,
      open: shop.open_seats.find((seat) => seat.size === size)?.count ?? 0,
    }))
}

/** 두 팀의 팬이 얼마나 모였는지. 서버가 앉은 인원을 주지 않으면 응원하는 가게 수로 센다. */
export function fansOf(shops: ReservableShop[]): { home: number; away: number; unit: '명' | '곳' } {
  const isCounted = shops.some(({ seated }) => seated !== undefined)
  const count = (side: 'home' | 'away') =>
    shops
      .filter((shop) => shop.side === side)
      .reduce((sum, { seated }) => sum + (isCounted ? (seated ?? 0) : 1), 0)
  return { home: count('home'), away: count('away'), unit: isCounted ? '명' : '곳' }
}
