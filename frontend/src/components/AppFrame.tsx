import { Link, Outlet, useLocation } from 'react-router'
import { isFramed } from '../lib/frame'
import { APP_ID } from '../lib/scroll'
import { placeOf } from '../lib/tabs'
import { AlleyScene } from './AlleyScene'
import { ClockButton, DemoPanel } from './DemoPanel'
import { BackIcon } from './icons'
import { RoleNav } from './RoleNav'
import { TourBar } from './Tour'

/**
 * 첫 화면과 팬 화면. 폰으로 들어오는 사람이 쓴다.
 * PC에서는 가운데에 폰 모양으로 놓고, 양옆을 소개와 시연 시계로, 뒤를 골목 그림으로 채운다.
 */
export function AppFrame() {
  const { pathname } = useLocation()
  const { title, back } = placeOf(pathname)

  return (
    <div className="relative md:grid md:min-h-dvh md:place-items-center md:overflow-clip md:bg-fence-deep md:py-6 lg:grid-cols-[1fr_auto_1fr] lg:gap-12 xl:gap-20">
      <AlleyScene className="absolute inset-x-0 bottom-0 h-72 w-full max-md:hidden" />
      <Intro />
      <div
        id={APP_ID}
        className="relative flex min-h-dvh flex-col bg-white md:h-[min(54rem,calc(100dvh-3rem))] md:min-h-0 md:w-[25.5rem] md:overflow-y-auto md:rounded-[2rem] md:shadow-[0_0_0_10px_#0b1512,0_30px_60px_rgb(0_0_0/0.45)] md:[scrollbar-width:none]"
      >
        <header className="sticky top-0 z-10 flex h-15 shrink-0 items-center gap-2 bg-white px-5">
          {back && (
            <Link to={back} aria-label="뒤로" className="-ml-2.5 grid size-10 place-items-center">
              <BackIcon />
            </Link>
          )}
          <h1 className={`flex-1 truncate ${title ? 'text-xl font-bold' : 'font-sign text-2xl'}`}>
            {title ?? '골목 외야석'}
          </h1>
          {!isFramed && <ClockButton />}
        </header>
        <main className="grow px-5 pt-1 pb-8">
          <Outlet />
        </main>
        <div className="sticky bottom-0 z-10">
          {!isFramed && <TourBar />}
          <RoleNav />
        </div>
      </div>
      <aside className="on-fence relative hidden w-60 justify-self-start text-white lg:block">
        <DemoPanel />
      </aside>
    </div>
  )
}

function Intro() {
  return (
    <div className="on-fence relative hidden max-w-sm justify-self-end pb-40 text-white lg:block">
      <p className="font-sign text-6xl leading-none xl:text-7xl">골목 외야석</p>
      <p className="mt-4 text-xl leading-relaxed text-white/85">
        표를 못 구한 밤,
        <br />
        잠실새내 골목에서 함께 봅니다.
      </p>
      <ul className="mt-6 flex gap-5 text-white/85">
        <li>
          <Link to="/owner" className="underline underline-offset-4 hover:text-white">
            사장님 화면
          </Link>
        </li>
        <li>
          <Link to="/city" className="underline underline-offset-4 hover:text-white">
            서울시 화면
          </Link>
        </li>
      </ul>
    </div>
  )
}
