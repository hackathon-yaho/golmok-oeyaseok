import { Link, Outlet, useLocation } from 'react-router'
import { isFramed } from '../lib/frame'
import { placeOf } from '../lib/tabs'
import { ClockStrip } from './DemoPanel'
import { TourBar } from './Tour'

/** 서울시의 관리 화면. PC에서 쓴다. 좁은 폭에서는 왼쪽 메뉴가 위로 올라온다. */
export function ConsoleFrame() {
  const { pathname } = useLocation()
  const { tabs, current } = placeOf(pathname)

  return (
    <div className="flex min-h-dvh flex-col bg-white text-[0.9375rem]">
      {!isFramed && (
        <div className="sticky top-0 z-10">
          <ClockStrip />
        </div>
      )}
      <div className="flex grow flex-col lg:flex-row">
        <aside className="shrink-0 border-rule bg-side px-3 max-lg:border-b max-lg:py-1 lg:w-55 lg:border-r lg:py-6">
          <Link to="/" className="mb-2 flex min-h-11 items-center px-3 text-[1.0625rem] font-bold tracking-tight max-lg:hidden">
            골목 외야석
          </Link>
          <nav aria-label="관리 메뉴">
            <ul className="flex gap-1 lg:flex-col">
              {tabs.map(({ to, label }) => (
                <li key={to}>
                  <Link
                    to={to}
                    aria-current={to === current ? 'page' : undefined}
                    className="flex min-h-11 items-center rounded-lg px-3 font-medium text-soft transition-colors hover:bg-chalk aria-[current=page]:bg-chalk-deep aria-[current=page]:font-bold aria-[current=page]:text-ink"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
        <main className="w-full max-w-[77.5rem] min-w-0 px-5 pt-6 pb-16 lg:px-10 lg:pt-8">
          <Outlet />
        </main>
      </div>
      <div className="sticky bottom-0 z-10">{!isFramed && <TourBar />}</div>
    </div>
  )
}
