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

const people = (seats: { size: number; count: number }[]) =>
  seats.reduce((sum, { size, count }) => sum + size * count, 0)

/** 내놓은 자리와 예약된 자리(명), 예매율(%). 서버가 준 자리 수를 더해 비율로만 보인다. */
export function fillOf(shops: ReservableShop[]): { offered: number; reserved: number; rate: number } {
  const offered = shops.reduce((sum, shop) => sum + people(shop.offered_seats), 0)
  const reserved = offered - shops.reduce((sum, shop) => sum + people(shop.open_seats), 0)
  return { offered, reserved, rate: offered > 0 ? Math.round((reserved / offered) * 100) : 0 }
}

/** 좌석 종류마다 내놓은 수와 예약된 수 */
export function seatsOf(shops: ReservableShop[]): { size: number; count: number; reserved: number }[] {
  const countOf = (key: 'offered_seats' | 'open_seats', size: number) =>
    shops.reduce((sum, shop) => sum + (shop[key].find((seat) => seat.size === size)?.count ?? 0), 0)
  return (shops[0]?.offered_seats ?? []).map(({ size }) => {
    const count = countOf('offered_seats', size)
    return { size, count, reserved: count - countOf('open_seats', size) }
  })
}
