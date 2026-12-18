import { Link, Outlet, useParams } from 'react-router'
import { useShops } from '../api/queries'
import { Notice, Pending } from '../components/Notice'

/** 사장님 화면 넷을 감싼다. 어느 가게인지와 가게 바꾸기를 늘 보인다. PC 폭에서는 왼쪽 메뉴에 있다. */
export function OwnerLayout() {
  const { shopId } = useParams()
  const shops = useShops()
  if (!shops.data) return <Pending {...shops} />

  const shop = shops.data.find(({ id }) => id === shopId)
  if (!shop) return <Notice>없는 가게입니다.</Notice>

  return (
    <>
      <div className="-mt-2 mb-4 flex items-center justify-between gap-3 border-b border-rule pb-1 lg:hidden">
        <p className="truncate font-semibold">
          {shop.name} <span className="font-normal text-muted">사장님</span>
        </p>
        <Link
          to="/owner"
          className="flex min-h-11 shrink-0 items-center text-sm font-medium text-muted underline underline-offset-4 hover:text-ink"
        >
          가게 바꾸기
        </Link>
      </div>
      {/* 가게를 바꾸면 앞 가게에서 넣던 값이 남지 않게 새로 그린다. */}
      <Outlet key={shop.id} />
    </>
  )
}
