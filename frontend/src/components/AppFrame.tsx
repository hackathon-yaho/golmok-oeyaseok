import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { useShops } from '../api/queries'
import { isFramed } from '../lib/frame'
import { APP_ID } from '../lib/scroll'
import { useSwipe } from '../lib/swipe'
import { placeOf } from '../lib/tabs'
import { ClockButton } from './DemoPanel'
import { GameButton } from './GamePicker'
import { BackIcon } from './icons'
import { InningBoard } from './InningBoard'
import { CommunityTabs, OwnerTabs, RoleNav, SLIDE } from './RoleNav'
import { TalkHeader } from './TalkHeader'

/** 첫 화면, 팬, 사장님 화면. 모두 폰으로 쓴다. PC에서는 야구장 그림 앞에 폰 모양으로 놓는다. */
export function AppFrame() {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const { title, back, shopId, board, roomId, isGround, hasComposer, isWriting } = placeOf(pathname)
  const isOwner = pathname.startsWith('/owner')
  const isHome = pathname === '/'
  // 커뮤니티 목록에서 옆으로 밀면 게시글과 오픈톡을 오간다.
  const swipe = useSwipe((direction) => {
    if (board === 'posts' && direction === 'left') navigate('/community/talk', { state: SLIDE })
    if (board === 'talk' && direction === 'right') navigate('/community', { state: SLIDE })
  })
  const slide = board && state === SLIDE ? (board === 'talk' ? 'animate-from-right' : 'animate-from-left') : ''

  return (
    // 그림은 PC 폭에서만 받는다.
    <div className="md:grid md:min-h-dvh md:place-items-center md:bg-[#14322c] md:bg-[url(/bg-stadium.webp)] md:bg-cover md:bg-bottom md:py-6">
      <div
        id={APP_ID}
        className="group/app relative flex min-h-dvh flex-col bg-white text-[1.0625rem] md:h-[min(50rem,calc(100dvh-3rem))] md:min-h-0 md:w-[24.375rem] md:overflow-y-auto md:rounded-[2rem] md:shadow-[0_16px_48px_rgb(0_0_0/0.18)] md:[scrollbar-width:none]"
      >
        <div
          className={`top-0 z-10 shrink-0 ${isHome ? 'absolute inset-x-0 text-white' : 'sticky bg-white'}`}
        >
          <header className="flex min-h-14 items-center gap-2 px-6">
            {back && (
              <Link to={back} aria-label="뒤로" className="-ml-4 grid size-11 shrink-0 place-items-center">
                <BackIcon />
              </Link>
            )}
            {roomId ? (
              <TalkHeader roomId={roomId} />
            ) : (
              <h1 className="min-w-0 flex-1 truncate text-xl font-bold tracking-[-0.01em]">
                {shopId ? <ShopName shopId={shopId} /> : title}
              </h1>
            )}
            {!isFramed && isOwner && <ClockButton />}
            {!isFramed && (isGround || isHome) && <GameButton isOnImage={isHome} />}
          </header>
          {shopId && <OwnerTabs />}
          {roomId && <InningBoard roomId={roomId} />}
          {board && <CommunityTabs />}
        </div>
        <main
          {...(board ? swipe : {})}
          className={`flex grow flex-col overflow-x-clip ${isHome ? '' : `${isGround ? 'bg-ground px-4' : 'px-6'} ${shopId ? 'pt-6' : 'pt-2'} ${hasComposer ? '' : 'pb-6'}`}`}
        >
          <div key={board} className={`flex grow flex-col ${slide}`}>
            <Outlet />
          </div>
        </main>
        {!isOwner && !isWriting && (
          <div className="sticky bottom-0 z-10 max-md:group-has-[[data-composer]:focus]/app:hidden">
            <RoleNav />
          </div>
        )}
      </div>
    </div>
  )
}

function ShopName({ shopId }: { shopId: string }) {
  const { data: shops } = useShops()
  return shops?.find(({ id }) => id === shopId)?.name
}
