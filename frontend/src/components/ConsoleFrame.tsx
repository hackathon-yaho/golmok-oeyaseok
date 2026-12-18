import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { useShops } from '../api/queries'
import { isFramed } from '../lib/frame'
import { placeOf } from '../lib/tabs'
import { ClockButton } from './DemoPanel'
import { BackIcon, DownIcon } from './icons'

/** 사장님과 서울시의 관리 화면. 화면을 가득 쓰고, 좁은 폭에서는 왼쪽 메뉴가 위로 올라온다. */
export function ConsoleFrame() {
  const { pathname } = useLocation()
  const { tabs, current, title, shopId, isScanning } = placeOf(pathname)

  return (
    <div className="flex min-h-dvh flex-col bg-ground text-base">
      <header className="sticky top-0 z-10 flex min-h-14 items-center gap-2.5 border-b border-rule bg-white pr-4 pl-2 lg:pr-6 lg:pl-4">
        <Link to="/" aria-label="첫 화면으로" className="grid size-11 shrink-0 place-items-center">
          <BackIcon />
        </Link>
        <span className="truncate text-lg font-bold tracking-tight">골목 외야석</span>
        {title && (
          <span className="shrink-0 rounded-md bg-accent-soft px-2 py-0.5 text-sm font-semibold text-accent-deep">
            {title}
          </span>
        )}
        <div className="ml-auto shrink-0">{!isFramed && <ClockButton />}</div>
      </header>
      <div className="flex grow flex-col lg:flex-row">
        {tabs.length > 0 && (
          <aside className="shrink-0 border-rule bg-white max-lg:border-b lg:w-60 lg:border-r">
            <div className="lg:sticky lg:top-14 lg:p-4">
              {shopId && (
                <div className={isScanning ? 'max-lg:hidden' : ''}>
                  <ShopPicker shopId={shopId} />
                </div>
              )}
              <nav aria-label="관리 메뉴" className="max-lg:overflow-x-auto">
                <ul className="flex max-lg:px-2 lg:flex-col lg:gap-1">
                  {tabs.map(({ to, label, Icon }) => (
                    <li key={to}>
                      <Link
                        to={to}
                        aria-current={to === current ? 'page' : undefined}
                        className="flex min-h-11 items-center gap-2.5 px-3 font-medium whitespace-nowrap text-muted transition-colors hover:text-ink focus-visible:-outline-offset-3 aria-[current=page]:font-bold aria-[current=page]:text-ink max-lg:aria-[current=page]:shadow-[inset_0_-2px_var(--color-ink)] lg:rounded-lg lg:hover:bg-chalk lg:aria-[current=page]:bg-accent-soft lg:aria-[current=page]:text-accent-deep"
                      >
                        <Icon className="size-5 max-lg:hidden" />
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </aside>
        )}
        <main className="mx-auto w-full max-w-[80rem] min-w-0 px-4 pt-5 pb-16 lg:px-8 lg:pt-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/** 지금 들어와 있는 가게. 로그인이 없어 누르면 다른 가게로 바꿀 수 있다. */
function ShopPicker({ shopId }: { shopId: string }) {
  const { data: shops } = useShops()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const shop = shops?.find(({ id }) => id === shopId)
  if (!shops || !shop) return null
  return (
    <div className="px-4 pt-3 pb-1 lg:mb-3 lg:p-0">
      <div className="relative flex items-center gap-2 rounded-xl bg-chalk px-3.5 py-2.5 transition-colors hover:bg-chalk-deep has-focus-visible:outline-2 has-focus-visible:outline-ink">
        <p className="min-w-0 flex-1">
          <span className="block text-sm text-muted">내 가게</span>
          <span className="block truncate font-bold">{shop.name}</span>
        </p>
        <DownIcon className="size-5 shrink-0 text-muted" />
        <select
          aria-label="가게 바꾸기"
          value={shopId}
          onChange={({ target }) => navigate(pathname.replace(`/owner/${shopId}`, `/owner/${target.value}`))}
          className="absolute inset-0 w-full cursor-pointer opacity-0"
        >
          {shops.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
