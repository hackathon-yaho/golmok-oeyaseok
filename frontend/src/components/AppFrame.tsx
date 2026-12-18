import { Link, Outlet, useLocation } from 'react-router'
import { useShops } from '../api/queries'
import { isFramed } from '../lib/frame'
import { APP_ID } from '../lib/scroll'
import { placeOf } from '../lib/tabs'
import { ClockStrip } from './DemoPanel'
import { BackIcon, DownIcon } from './icons'
import { OwnerTabs, RoleNav } from './RoleNav'
import { TourBar } from './Tour'

/** 첫 화면, 팬, 사장님 화면. 모두 폰으로 쓴다. PC에서는 가운데에 폰 모양으로 놓는다. */
export function AppFrame() {
  const { pathname } = useLocation()
  const { title, back, shopId } = placeOf(pathname)
  const isHome = pathname === '/'
  const isOwner = pathname.startsWith('/owner')

  return (
    <div className="md:grid md:min-h-dvh md:place-items-center md:bg-chalk-deep md:py-6">
      <div
        id={APP_ID}
        className="relative flex min-h-dvh flex-col bg-white text-[1.0625rem] md:h-[min(50rem,calc(100dvh-3rem))] md:min-h-0 md:w-[24.375rem] md:overflow-y-auto md:rounded-[2rem] md:shadow-[0_12px_40px_rgb(0_0_0/0.12)] md:[scrollbar-width:none]"
      >
        <div className="sticky top-0 z-10 shrink-0 bg-white">
          {!isFramed && <ClockStrip />}
          {!isHome && (
            <header className="flex min-h-13 items-center px-6">
              {back && (
                <Link to={back} aria-label="뒤로" className="-ml-4 grid size-11 shrink-0 place-items-center">
                  <BackIcon />
                </Link>
              )}
              {shopId && <ShopSwitch shopId={shopId} />}
              {title && (
                <h1
                  className={`text-2xl leading-snug font-bold tracking-[-0.01em] whitespace-pre-line ${back ? '' : 'pt-6 pb-2'}`}
                >
                  {title}
                </h1>
              )}
            </header>
          )}
          {shopId && <OwnerTabs />}
        </div>
        <main className={`grow px-6 pb-10 ${shopId ? 'pt-6' : 'pt-3'}`}>
          <Outlet />
        </main>
        <div className="sticky bottom-0 z-10">
          {!isFramed && <TourBar />}
          {!isOwner && <RoleNav />}
        </div>
      </div>
    </div>
  )
}

/** 지금 어느 가게인지. 누르면 가게를 바꾼다. */
function ShopSwitch({ shopId }: { shopId: string }) {
  const { data: shops } = useShops()
  return (
    <Link to="/owner" title="가게 바꾸기" className="flex min-h-11 items-center gap-1 font-bold">
      {shops?.find(({ id }) => id === shopId)?.name}
      <DownIcon className="size-[1.125rem]" />
    </Link>
  )
}
