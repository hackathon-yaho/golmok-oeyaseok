import { useState } from 'react'
import { Link } from 'react-router'
import { useDemo, useFetchReservations, useGames } from '../api/queries'
import { AlleyScene } from '../components/AlleyScene'
import { CrowdDots } from '../components/CrowdDots'
import { ArrowIcon } from '../components/icons'
import { Matchup } from '../components/Matchup'
import { ResetDialog } from '../components/ResetDialog'
import { Button, ErrorText, SectionTitle } from '../components/ui'
import { buttonClass } from '../lib/button'
import { formatDate, formatNumber } from '../lib/format'
import { SCENES } from '../lib/scenes'
import { TOUR, useTour } from '../lib/tour'

const MANAGERS = [
  { to: '/owner', name: '사장님', description: '예보를 보고 자리를 내놓고, 오늘 손님을 받습니다' },
  { to: '/city', name: '서울시', description: '경기별 리포트와 달별 골목 흐름을 봅니다' },
]

/** S-01 첫 화면. 서비스를 소개하고 역할과 따라 해 보기로 보낸다. */
export function HomePage() {
  return (
    <main>
      <Hero />
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-7 px-4 pt-5 pb-12 md:px-6 lg:grid-cols-2 lg:gap-14 lg:pt-12">
        <Roles />
        <TourList />
      </div>
    </main>
  )
}

function Hero() {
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
    <div className="on-fence bg-fence text-white">
      <AlleyScene className="block h-28 w-full sm:h-48 lg:h-60" />
      <div className="border-t-6 border-line">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 py-5 md:px-6 lg:grid-cols-2 lg:items-center lg:gap-14 lg:py-10">
          <div>
            <h1 className="font-sign text-[2.25rem] leading-none md:text-6xl">골목 외야석</h1>
            <p className="mt-1.5 text-white/85 md:mt-2 md:text-xl">
              표를 못 구한 밤, 잠실새내 골목에서 함께 봅니다.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:flex md:mt-5">
              <Button
                tone="accent"
                disabled={tour.isMoving}
                onClick={() => void start()}
                className="px-3 md:min-h-13 md:px-6"
              >
                따라 해 보기
                <ArrowIcon className="size-5" />
              </Button>
              <Link to="/fan" className={buttonClass('onFence', 'px-3 md:min-h-13 md:px-6')}>
                자리 예약하기
              </Link>
            </div>
          </div>
          <NextGame />
        </div>
      </div>
      {isRestarting && (
        <ResetDialog
          title="처음부터 다시 해 볼까요?"
          keepLabel="이어서 하기"
          onKeep={() => void tour.go(0)}
          onReset={() => void tour.go(0)}
          onClose={() => setIsRestarting(false)}
        />
      )}
    </div>
  )
}

/** 왜 골목에 자리가 필요한지를 다음 경기의 예보로 보인다. 예보가 없으면 자리를 비운다. */
function NextGame() {
  const { data: games } = useGames()
  const game = games?.find(({ is_replay, forecast }) => is_replay && forecast?.is_overflow)
  if (!game?.forecast) return null

  return (
    <section className="border-t border-white/20 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-14">
      <p className="text-white/85">
        {formatDate(game.start_at)} <Matchup game={game} />
      </p>
      <p className="mt-0.5 md:text-[1.0625rem]">
        <strong className="font-sign text-3xl font-normal text-line md:text-5xl">
          {formatNumber(game.forecast.overflow)}명
        </strong>{' '}
        표를 못 구할 것으로 보입니다
      </p>
      <div className="mt-3">
        <CrowdDots forecast={game.forecast} onFence />
      </div>
    </section>
  )
}

function Roles() {
  return (
    <nav aria-label="역할">
      <SectionTitle>역할 고르기</SectionTitle>
      <Link
        to="/fan"
        className="group mt-3 flex items-center gap-4 rounded-xl bg-grass px-4 py-3.5 text-white md:p-5 transition-colors hover:bg-grass-dark"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-sign text-2xl md:text-3xl">팬</span>
          <span className="block text-white/90">골목 가게를 골라 자리를 잡습니다</span>
        </span>
        <ArrowIcon className="size-6 shrink-0 transition-transform group-hover:translate-x-1" />
      </Link>
      <ul className="mt-2 grid grid-cols-2 gap-2">
        {MANAGERS.map(({ to, name, description }) => (
          <li key={to}>
            <Link
              to={to}
              className="block h-full rounded-xl border border-rule bg-white px-4 py-3 transition-colors hover:border-grass md:p-5"
            >
              <span className="block font-sign text-xl text-grass-dark md:text-2xl">{name}</span>
              <span className="mt-1 block text-sm leading-snug text-muted md:text-base">
                {description}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function TourList() {
  const tour = useTour()
  return (
    <section>
      <SectionTitle>따라 해 보기</SectionTitle>
      <ol className="mt-3 overflow-hidden rounded-xl border border-rule bg-white">
        {TOUR.map(({ role, scene, title }, i) => (
          <li key={title} className="border-rule not-first:border-t">
            <button
              type="button"
              disabled={tour.isMoving}
              onClick={() => void tour.go(i)}
              className="group flex w-full items-center gap-3.5 px-4 py-2.5 text-left md:py-3 transition-colors hover:bg-fence-soft focus-visible:-outline-offset-3 disabled:opacity-60 sm:px-5"
            >
              <span className="w-5 shrink-0 text-center font-sign text-2xl md:text-3xl text-grass-dark">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-muted">
                  {SCENES.find(({ id }) => id === scene)?.label}, {role}
                </span>
                <span className="block leading-snug font-semibold">{title}</span>
              </span>
              <ArrowIcon className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-1" />
            </button>
          </li>
        ))}
      </ol>
      <ErrorText error={tour.error} />
    </section>
  )
}
