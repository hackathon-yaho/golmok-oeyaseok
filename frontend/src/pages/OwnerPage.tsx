import { Navigate } from 'react-router'
import { useReservations, useShops } from '../api/queries'
import { Pending } from '../components/Notice'

/**
 * 로그인이 없어 사장님 계정은 하나로 본다. 방금 예약한 가게가 있으면 그 가게로,
 * 없으면 목록의 첫 가게로 들어간다. 그래야 내 번호를 사장님 화면에서 확인할 수 있다.
 */
export function OwnerPage() {
  const shops = useShops()
  const mine = useReservations()
  if (!shops.data) return <Pending {...shops} />
  if (!mine.data) return <Pending {...mine} />

  const last = mine.data.reservations.findLast(({ status }) => status !== 'canceled')
  return <Navigate to={`/owner/${last?.shop.id ?? shops.data[0].id}`} replace />
}
