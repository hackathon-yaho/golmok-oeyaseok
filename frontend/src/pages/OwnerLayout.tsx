import { Outlet, useParams } from 'react-router'
import { useShops } from '../api/queries'
import { Notice, Pending } from '../components/Notice'

/** 사장님 화면 넷을 감싼다. 어느 가게인지와 메뉴는 화면 틀(ConsoleFrame)이 보인다. */
export function OwnerLayout() {
  const { shopId } = useParams()
  const shops = useShops()
  if (!shops.data) return <Pending {...shops} />

  const shop = shops.data.find(({ id }) => id === shopId)
  if (!shop) return <Notice>없는 가게예요.</Notice>

  // 가게를 바꾸면 앞 가게에서 넣던 값이 남지 않게 새로 그린다.
  return <Outlet key={shop.id} />
}
