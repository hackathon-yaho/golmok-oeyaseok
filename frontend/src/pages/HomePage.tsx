import { useState } from 'react'
import { Link } from 'react-router'
import { useDemo, useFetchReservations, useGames, useReservations } from '../api/queries'
import { ChevronIcon, TicketIcon } from '../components/icons'
import { Matchup } from '../components/Matchup'
import { ResetDialog } from '../components/ResetDialog'
import { ErrorText } from '../components/ui'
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
    <div className="grid gap-7">
      <div className="grid gap-3">
        <p className="mb-1 text-2xl leading-snug font-bold">
          표를 못 구한 밤,
          <br />
          골목 가게에서 함께 봅니다
        </p>
        <NextGame />
        <MyTicket />
      </div>
      <TourSteps />
      <Roles />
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
    <section className="rounded-2xl bg-chalk p-5">
      <p className="text-sm text-muted">{formatDateTime(game.start_at)}</p>
      <Matchup game={game} className="block text-2xl font-bold" />
      {game.forecast?.is_overflow && (
        <p className="mt-1 text-muted">
          <strong className="text-grass-dark">{formatNumber(game.forecast.overflow)}명</strong>이
          표를 못 구할 것으로 보입니다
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
      className="flex min-h-14 items-center gap-3 rounded-2xl bg-fence-soft px-5 transition-colors hover:bg-[#d7e6de]"
    >
      <TicketIcon className="size-6 shrink-0 text-grass-dark" />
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
      <h2 className="font-bold">따라 해 보기</h2>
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
              <span className="grid size-10 place-items-center rounded-full border border-rule bg-white text-base font-bold text-grass-dark transition-colors group-hover:border-grass group-hover:bg-fence-soft">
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
    <nav aria-label="역할">
      <h2 className="font-bold">역할 고르기</h2>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {ROLES.map(({ to, name }) => (
          <li key={to}>
            <Link
              to={to}
              className="grid min-h-12 place-items-center rounded-xl border border-rule font-semibold transition-colors hover:border-grass"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
