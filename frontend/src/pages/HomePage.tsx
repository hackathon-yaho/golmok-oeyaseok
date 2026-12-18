import { useState } from 'react'
import { Link } from 'react-router'
import { useDemo, useFetchReservations, useGames, useReservations } from '../api/queries'
import { ChevronIcon, TicketIcon } from '../components/icons'
import { Matchup, TeamLogos } from '../components/Matchup'
import { ResetDialog } from '../components/ResetDialog'
import { Band, ErrorText, SectionTitle } from '../components/ui'
import { buttonClass } from '../lib/button'
import { formatDateTime, formatNumber } from '../lib/format'
import { TOUR, useTour } from '../lib/tour'

const ROLES = [
  { to: '/fan', name: '팬' },
  { to: '/owner', name: '사장님' },
  { to: '/city', name: '서울시' },
]

/** S-01 첫 화면. 할 일은 예약 하나이고, 나머지는 작게 둔다. 스크롤 없이 한 화면에 들어온다. */
export function HomePage() {
  return (
    <>
      <h1 className="pt-4 text-[2rem] leading-tight font-bold tracking-[-0.03em]">골목 외야석</h1>
      <p className="mt-1.5 text-soft">야구장 표가 없는 날, 잠실 골목 가게에서 같이 봐요</p>
      <NextGame />
      <MyTicket />
      <Band />
      <TourSteps />
      <Roles />
    </>
  )
}

/** 외야석이 열린 경기 하나와 지금 할 일 하나 */
function NextGame() {
  const { data: demo } = useDemo()
  const { data: games } = useGames()
  if (!games) return null

  const game = games.find(({ is_replay }) => is_replay)
  if (!game) {
    return (
      <Link to="/fan" className={buttonClass('primary', 'mt-6 w-full')}>
        다음 경기 보기
      </Link>
    )
  }
  const isPlaying = demo?.scene === 'eighth_inning'
  return (
    <section className="mt-6">
      <div className="flex items-center gap-3">
        <TeamLogos game={game} />
        <div>
          <Matchup game={game} className="block text-lg leading-snug font-bold" />
          <p className="text-[0.9375rem] text-muted">{formatDateTime(game.start_at)}</p>
        </div>
      </div>
      {game.forecast?.is_overflow && (
        <p className="mt-3 text-soft">
          <strong className="text-ink">{formatNumber(game.forecast.overflow)}명</strong>쯤 표를 못
          구해요
        </p>
      )}
      <Link
        to={isPlaying ? '/fan/walk-in' : `/fan/games/${game.id}`}
        className={buttonClass('primary', 'mt-4 w-full')}
      >
        {isPlaying ? '바로 앉을 자리 받기' : '자리 예약하기'}
      </Link>
    </section>
  )
}

/** 곧 쓸 입장권이 있으면 첫 화면에서 바로 연다. */
function MyTicket() {
  const { data } = useReservations()
  const ticket = data?.reservations.findLast(({ status }) => status === 'reserved')
  if (!ticket) return null
  return (
    <Link
      to="/fan/reservations"
      className="mt-2 flex min-h-14 items-center gap-3 rounded-xl bg-chalk px-4 transition-colors hover:bg-chalk-deep"
    >
      <TicketIcon className="size-6 shrink-0" />
      <span className="min-w-0 flex-1 truncate font-semibold">{ticket.shop.name} 입장 QR</span>
      <ChevronIcon className="size-5 shrink-0 text-muted" />
    </Link>
  )
}

/** 따라 해 보기 다섯 단계(R-DEMO-09). 누르면 그때의 그 화면으로 간다. */
function TourSteps() {
  const tour = useTour()
  const { data: demo } = useDemo()
  const fetchReservations = useFetchReservations()
  const [isRestarting, setIsRestarting] = useState(false)

  /** 한 경기는 한 번만 예약할 수 있어, 이미 해 본 사람이 1단계로 오면 되돌리고 시작할지 묻는다. */
  async function go(index: number) {
    if (index === 0) {
      const mine = await fetchReservations().catch(() => null)
      const isUsed = demo?.scene !== 'week_before' || Boolean(mine?.reservations.length)
      if (isUsed) return setIsRestarting(true)
    }
    await tour.go(index)
  }

  return (
    <section>
      <SectionTitle>따라 해 보기</SectionTitle>
      <ol className="relative mt-3 grid grid-cols-5">
        {/* 순서를 잇는 선. 첫 동그라미와 끝 동그라미의 가운데까지만 긋는다. */}
        <li aria-hidden="true" className="absolute top-5 right-[10%] left-[10%] h-px bg-rule" />
        {TOUR.map(({ role, word, short }, i) => (
          <li key={word} className="relative">
            <button
              type="button"
              aria-label={`${i + 1} ${word}, ${role}: ${short}`}
              disabled={tour.isMoving}
              onClick={() => void go(i)}
              className="group flex w-full flex-col items-center gap-1.5 text-[0.8125rem] font-medium whitespace-nowrap disabled:opacity-60"
            >
              <span className="grid size-10 place-items-center rounded-full bg-chalk-deep text-base font-bold transition-colors group-hover:bg-ink group-hover:text-white">
                {i + 1}
              </span>
              {word}
            </button>
          </li>
        ))}
      </ol>
      <ErrorText error={tour.error} />
      {isRestarting && (
        <ResetDialog
          title="처음부터 다시 해 볼까요?"
          keepLabel="이어서 하기"
          onKeep={() => void tour.go(0)}
          onReset={() => void tour.go(0)}
          onClose={() => setIsRestarting(false)}
        />
      )}
    </section>
  )
}

function Roles() {
  return (
    <nav aria-label="역할" className="mt-7">
      <SectionTitle>역할 고르기</SectionTitle>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {ROLES.map(({ to, name }) => (
          <li key={to}>
            <Link
              to={to}
              className="grid min-h-13 place-items-center rounded-xl bg-chalk font-semibold transition-colors hover:bg-chalk-deep"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
