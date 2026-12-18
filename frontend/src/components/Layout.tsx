import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useDemo, useShops } from '../api/queries'
import { isFramed } from '../lib/frame'
import { placeOf } from '../lib/tabs'
import { DemoBar } from './DemoBar'
import { Pending } from './Notice'
import { RoleNav } from './RoleNav'
import { TourBar, TourProvider } from './Tour'

/** 시연을 먼저 연 다음 화면을 그린다. 그 전에 다른 것을 부르면 서버가 방문자를 모른다. */
export function Layout() {
  const demo = useDemo()
  if (!demo.data) return <Pending {...demo} />

  return (
    <TourProvider>
      {/* 내용이 짧아도 관리 화면의 왼쪽 메뉴가 바닥까지 닿게 화면 높이를 채운다. */}
      <div className="flex min-h-dvh flex-col">
        {!isFramed && <DemoBar demo={demo.data} />}
        {/* 폰에서는 아래에 붙고, 넓은 화면에서는 시연 띠 밑에 놓인다. */}
        <div className="fixed inset-x-0 bottom-0 z-20 md:static">
          {!isFramed && <TourBar />}
          <RoleNav />
        </div>
        <Outlet />
      </div>
    </TourProvider>
  )
}

/** 팬 화면. 폰으로 들어오는 사람이 쓰므로 넓은 화면에서도 폰처럼 한 줄로 보인다. */
export function FanFrame() {
  return (
    <main className="tab-space mx-auto w-full max-w-lg px-4 pt-4 md:pt-8">
      <Outlet />
    </main>
  )
}

/** 사장님과 서울시의 관리 화면. PC 폭에서는 왼쪽에 메뉴가 서고 넓게 쓴다. */
export function ConsoleFrame() {
  const { pathname } = useLocation()
  const { tabs, shopId } = placeOf(pathname)

  return (
    <div className="grow lg:flex">
      {tabs.length > 0 && (
        <aside className="hidden w-60 shrink-0 border-r border-rule bg-white lg:block">
          {/* 시연 띠에서 내려도 남는 높이만큼 띄워 함께 따라온다. */}
          <div className="sticky top-16 px-3 py-6">
            <div className="px-3 pb-5">
              {shopId ? <ShopName shopId={shopId} /> : <p className="font-sign text-3xl">서울시</p>}
            </div>
            <nav aria-label="관리 메뉴">
              <ul className="grid gap-1">
                {tabs.map(({ to, label, Icon }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end
                      className="flex min-h-12 items-center gap-3 rounded-lg px-3 font-medium text-muted transition-colors hover:bg-chalk hover:text-ink aria-[current=page]:bg-fence aria-[current=page]:font-semibold aria-[current=page]:text-white"
                    >
                      <Icon className="size-5" />
                      {label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </aside>
      )}
      <main className="tab-space mx-auto w-full max-w-6xl min-w-0 px-4 pt-4 md:px-8 md:pt-8">
        <Outlet />
      </main>
    </div>
  )
}

function ShopName({ shopId }: { shopId: string }) {
  const { data: shops } = useShops()
  return (
    <>
      <p className="font-sign text-3xl">{shops?.find(({ id }) => id === shopId)?.name}</p>
      <Link
        to="/owner"
        className="mt-1 inline-flex min-h-8 items-center text-sm text-muted underline underline-offset-4 hover:text-ink"
      >
        가게 바꾸기
      </Link>
    </>
  )
}
