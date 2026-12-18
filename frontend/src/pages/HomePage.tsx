import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useDemo, useMyTicket, usePosts, useShopBoard, useTalks } from '../api/queries'
import { FanBar } from '../components/FanBar'
import { GameHero } from '../components/GameHero'
import { ChevronIcon } from '../components/icons'
import { TicketCard } from '../components/TicketCard'
import { buttonClass } from '../lib/button'
import { isStarted, openCount, registeredShops } from '../lib/seats'
import { usePlan, useSelectedId } from '../lib/selected'

/** S-01 첫 화면. 지금 경기 아래에 두 갈래 길을 둔다. 예약과 커뮤니티에서 지금 볼 것만 조금 꺼내 보인다. */
export function HomePage() {
  const { data: talks } = useTalks()
  const selectedId = useSelectedId()
  const room = talks?.find(({ game }) => game.id === selectedId) ?? talks?.[0]
  const ticket = useMyTicket()

  return (
    <div className="flex grow flex-col bg-ground">
      <GameHero room={room} />
      <div className="relative -mt-7 grid gap-3 px-4">
        {ticket && <TicketCard ticket={ticket} />}
        <SeatCard />
        <CommunityCard onlineCount={room?.online_count} />
      </div>
      <nav aria-label="역할" className="mt-auto flex justify-center gap-5 pt-5 pb-3 text-sm text-muted">
        <Link to="/owner" className="py-2 hover:text-ink">
          사장님
        </Link>
        <Link to="/city" className="py-2 hover:text-ink">
          서울시
        </Link>
      </nav>
    </div>
  )
}

interface CardProps {
  to: string
  title: string
  aside?: ReactNode
  children?: ReactNode
}

function Card({ to, title, aside, children }: CardProps) {
  return (
    <section className="card p-5">
      <Link to={to} className="flex items-center gap-1">
        <h2 className="text-lg font-bold">{title}</h2>
        <span className="ml-auto text-[0.9375rem] text-muted">{aside}</span>
        <ChevronIcon className="-mr-1 size-5 text-faint" />
      </Link>
      {children}
    </section>
  )
}

/** 경기 전에는 남은 자리를, 시작한 뒤에는 어느 팀 팬이 모였는지 보인다. */
function SeatCard() {
  const { data: demo } = useDemo()
  const selectedId = useSelectedId()
  const { data: board } = useShopBoard(selectedId)
  const plan = usePlan(selectedId)
  if (!demo || !board) return <Card to="/fan" title="골목 식당 예약" />

  const shops = registeredShops(board.shops)
  if (shops.length === 0) {
    return (
      <Card to="/fan" title="골목 식당 예약">
        <p className="mt-2 text-[0.9375rem] text-muted">이 경기는 아직 골목 자리를 열지 않았어요</p>
      </Card>
    )
  }
  // 응원팀을 정했으면 그 팀의 가게를 먼저 보인다.
  const open = shops
    .filter((shop) => openCount(shop, plan?.party) > 0)
    .toSorted((a, b) => Number(b.side === plan?.side) - Number(a.side === plan?.side))
  const isPlaying = isStarted(board.game, demo.now)
  // 입장하기 전에는 예약 하나만 할 수 있어, 티켓이 있으면 자리를 더 권하지 않는다.
  const canReserve = !isPlaying && board.is_accepting && !board.is_reserved
  return (
    <Card
      to="/fan"
      title={demo.scene === 'next_day' ? '어제 골목 응원' : isPlaying ? '지금 골목 응원' : '골목 식당 예약'}
      aside={!isPlaying && `${open.length}곳 남음`}
    >
      {isPlaying && (
        <div className="mt-4">
          <FanBar game={board.game} shops={shops} />
        </div>
      )}
      {canReserve && (
        <ul className="mt-2">
          {open.slice(0, 3).map((shop) => (
            <li key={shop.id} className="flex items-center justify-between gap-3 border-rule py-3 not-first:border-t">
              <span className="min-w-0 truncate">
                <span className="font-semibold">{shop.name}</span>{' '}
                <span className="text-[0.9375rem] text-muted">{shop.category}</span>
              </span>
              <span className="shrink-0 text-[0.9375rem] font-semibold text-accent">{openCount(shop, plan?.party)}자리</span>
            </li>
          ))}
        </ul>
      )}
      {canReserve && (
        <Link to="/fan" className={buttonClass('primary', 'mt-2 min-h-12! w-full')}>
          자리 고르기
        </Link>
      )}
    </Card>
  )
}

function CommunityCard({ onlineCount }: { onlineCount: number | undefined }) {
  const { data: posts } = usePosts()
  return (
    <Card to="/community" title="커뮤니티" aside={onlineCount && `${onlineCount}명 접속 중`}>
      <ul className="mt-2">
        {posts?.slice(0, 2).map(({ id, title, comment_count }) => (
          <li key={id} className="border-rule not-first:border-t">
            <Link to={`/community/posts/${id}`} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0 truncate">{title}</span>
              <span className="shrink-0 text-[0.9375rem] text-muted">댓글 {comment_count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
