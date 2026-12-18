import { useState } from 'react'
import { Link } from 'react-router'
import { useDemo, useFetchReservations, useGames, useReservations } from '../api/queries'
import { CrowdDots } from '../components/CrowdDots'
import { ChevronIcon, ReportIcon, StoreIcon, TicketIcon } from '../components/icons'
import { Matchup } from '../components/Matchup'
import { ResetDialog } from '../components/ResetDialog'
import { ErrorText, SectionTitle } from '../components/ui'
import { buttonClass } from '../lib/button'
import { formatDateTime, formatNumber } from '../lib/format'
import { TOUR, useTour } from '../lib/tour'

const ROLES = [
  { to: '/fan', name: '팬', Icon: TicketIcon },
  { to: '/owner', name: '사장님', Icon: StoreIcon },
  { to: '/city', name: '서울시', Icon: ReportIcon },
]

/** S-01 첫 화면 */
export function HomePage() {
  return (
    <div className="grid gap-8">
      <div className="grid gap-3">
        <p className="mb-1 text-2xl leading-snug font-bold">
          표를 못 구한 밤,
          <br />
          잠실새내 골목에서 함께 봅니다
        </p>
        <NextGame />
        <MyTicket />
      </div>
      <Roles />
      <TourList />
    </div>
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
      <Link to="/fan" className={buttonClass('primary', 'w-full')}>
        다음 경기 보기
      </Link>
    )
  }
  const isPlaying = demo?.scene === 'eighth_inning'
  return (
    <section className="on-fence rounded-2xl bg-fence p-5 text-white">
      <p className="text-white/80">{formatDateTime(game.start_at)}</p>
      <Matchup game={game} className="block text-2xl font-bold" />
      {game.forecast?.is_overflow && (
        <>
          <p className="mt-4">
            <strong className="text-line">{formatNumber(game.forecast.overflow)}명</strong>이 표를 못
            구할 것으로 보입니다
          </p>
          <div className="mt-3">
            <CrowdDots forecast={game.forecast} onFence />
          </div>
        </>
      )}
      <Link
        to={isPlaying ? '/fan/walk-in' : `/fan/games/${game.id}`}
        className={buttonClass('accent', 'mt-5 w-full')}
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
      className="flex items-center gap-3.5 rounded-2xl bg-fence-soft p-4 transition-colors hover:bg-[#d7e6de]"
    >
      <TicketIcon className="size-7 shrink-0 text-grass-dark" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">
          {ticket.shop.name} {ticket.party_size}명
        </span>
        <span className="block text-sm text-muted">입장 QR 보기</span>
      </span>
      <ChevronIcon className="size-5 shrink-0 text-muted" />
    </Link>
  )
}

function Roles() {
  return (
    <nav aria-label="역할">
      <SectionTitle>역할 고르기</SectionTitle>
      <ul className="mt-3 grid grid-cols-3 gap-2.5">
        {ROLES.map(({ to, name, Icon }) => (
          <li key={to}>
            <Link
              to={to}
              className="flex flex-col items-center gap-1.5 rounded-2xl bg-chalk py-4 font-semibold transition-colors hover:bg-fence-soft"
            >
              <Icon className="size-7 text-grass-dark" />
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** 따라 해 보기 다섯 단계(R-DEMO-09) */
function TourList() {
  const tour = useTour()
  const { data: demo } = useDemo()
  const fetchReservations = useFetchReservations()
  const [isRestarting, setIsRestarting] = useState(false)

  /** 한 경기는 한 번만 예약할 수 있어, 이미 해 본 사람에게는 되돌리고 시작할지 묻는다. */
  async function start() {
    const mine = await fetchReservations().catch(() => null)
    const isUsed = demo?.scene !== 'week_before' || Boolean(mine?.reservations.length)
    if (isUsed) setIsRestarting(true)
    else await tour.go(0)
  }

  return (
    <section>
      <div className="flex items-center justify-between">
        <SectionTitle>따라 해 보기</SectionTitle>
        <button
          type="button"
          disabled={tour.isMoving}
          onClick={() => void start()}
          className="min-h-10 rounded-full bg-line px-4 text-sm font-bold transition-colors hover:bg-[#ffdd6e]"
        >
          처음부터 하기
        </button>
      </div>
      <ol className="mt-2">
        {TOUR.map(({ role, short }, i) => (
          <li key={short} className="border-rule not-first:border-t">
            <button
              type="button"
              disabled={tour.isMoving}
              onClick={() => void tour.go(i)}
              className="flex min-h-13 w-full items-center gap-3.5 text-left disabled:opacity-60"
            >
              <span className="w-4 text-center font-bold text-grass-dark tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1 font-medium">{short}</span>
              <span className="text-sm text-muted">{role}</span>
              <ChevronIcon className="size-4 shrink-0 text-muted" />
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
