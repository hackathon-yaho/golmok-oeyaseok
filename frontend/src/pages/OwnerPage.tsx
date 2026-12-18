import { Navigate } from 'react-router'
import { useDemo, useReservations, useShopBoard, useShops } from '../api/queries'
import { Pending } from '../components/Notice'
import { registeredShops } from '../lib/seats'

/**
 * 로그인을 건너뛰고 사장님 계정 하나로 들어간다. 방금 예약한 가게가 있으면 그 가게로(내 번호를 사장님 화면에서
 * 확인할 수 있다), 없으면 자리를 내놓은 첫 가게로 간다. 다른 가게는 들어간 뒤 메뉴 위에서 고른다.
 */
export function OwnerPage() {
  const { data: demo } = useDemo()
  const shops = useShops()
  const mine = useReservations()
  const board = useShopBoard(demo?.replay_game.id ?? '')
  if (!shops.data) return <Pending {...shops} />
  if (!mine.data) return <Pending {...mine} />
  if (!board.data) return <Pending {...board} />

  const last = mine.data.reservations.findLast(({ status }) => status !== 'canceled')
  const first = registeredShops(board.data.shops)[0] ?? shops.data[0]
  return <Navigate to={`/owner/${last?.shop.id ?? first.id}`} replace />
}
