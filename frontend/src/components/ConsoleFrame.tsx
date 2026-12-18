import { Link, Outlet, useLocation } from 'react-router'
import { useShops } from '../api/queries'
import { isFramed } from '../lib/frame'
import { placeOf } from '../lib/tabs'
import { ClockButton, DemoPanel } from './DemoPanel'
import { RoleNav } from './RoleNav'
import { TourBar } from './Tour'

/** 사장님과 서울시의 관리 화면. PC 폭에서는 왼쪽에 메뉴와 시연 시계가 서고 나머지를 넓게 쓴다. */
export function ConsoleFrame() {
  const { pathname } = useLocation()
  const { tabs, current, shopId } = placeOf(pathname)

  return (
    <div className="lg:flex">
      <aside className="hidden w-60 shrink-0 border-r border-rule bg-white lg:block">
        <div className="sticky top-0 flex h-dvh flex-col overflow-y-auto px-3 py-5">
          <Link to="/" className="px-3 font-sign text-lg text-muted hover:text-ink">
            골목 외야석
          </Link>
          <div className="mt-5 px-3">
            {shopId ? (
              <ShopName shopId={shopId} />
            ) : (
              <p className="font-sign text-3xl">{tabs.length > 0 ? '서울시' : '사장님'}</p>
            )}
          </div>
          <nav aria-label="관리 메뉴" className="mt-4">
            <ul className="grid gap-1">
              {tabs.map(({ to, label, Icon }) => (
                <li key={to}>
                  <Link
                    to={to}
                    aria-current={to === current ? 'page' : undefined}
                    className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium text-muted transition-colors hover:bg-chalk hover:text-ink aria-[current=page]:bg-fence-soft aria-[current=page]:font-bold aria-[current=page]:text-grass-dark"
                  >
                    <Icon className="size-5" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {!isFramed && (
            <div className="mt-auto border-t border-rule px-3 pt-4">
              <DemoPanel title="시간 옮기기" />
            </div>
          )}
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 grow flex-col bg-chalk">
        <header className="sticky top-0 z-10 flex h-15 items-center justify-between gap-3 border-b border-rule bg-white px-4 lg:hidden">
          <Link to="/" className="font-sign text-2xl">
            골목 외야석
          </Link>
          {!isFramed && <ClockButton />}
        </header>
        <main className="mx-auto w-full max-w-6xl grow px-4 pt-5 pb-10 md:px-8 md:pt-8">
          <Outlet />
        </main>
        <div className="sticky bottom-0 z-10">
          {!isFramed && <TourBar />}
          <div className="lg:hidden">
            <RoleNav />
          </div>
        </div>
      </div>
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
