import type { ReactNode } from 'react'
import { useDemo } from '../api/queries'
import type { GameRef } from '../api/types'
import { formatDateTime, formatUntil } from '../lib/format'
import { isStarted } from '../lib/seats'
import { Donut } from './Charts'
import { Matchup, TeamLogos } from './Matchup'

interface Props {
  game: GameRef
  /** 가장 크게 보일 비율 */
  rate: { label: string; value: number }
  /** 비율이 무엇을 뜻하는지 한 문장으로 */
  title: ReactNode
  stats: { label: string; value: string }[]
}

/** 통계 화면의 맨 위. 가장 중요한 비율 하나를 크게 두고, 나머지 숫자를 옆에 늘어놓는다. */
export function StatHero({ game, rate, title, stats }: Props) {
  const { data: demo } = useDemo()
  const state =
    demo &&
    (demo.scene === 'next_day'
      ? '경기 끝'
      : isStarted(game, demo.now)
        ? '지금 경기 중'
        : `경기까지 ${formatUntil(game.start_at, demo.now)}`)

  return (
    <section className="grid items-center gap-x-10 gap-y-6 rounded-3xl bg-linear-to-br from-[#08291f] to-accent p-6 text-white sm:grid-cols-[auto_1fr] lg:p-8">
      <Donut value={rate.value} label={rate.label} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <TeamLogos game={game} />
          <p className="leading-snug">
            <Matchup game={game} className="block font-semibold" />
            <span className="block text-[0.9375rem] text-white/80">{formatDateTime(game.start_at)}</span>
          </p>
          {state && <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">{state}</span>}
        </div>
        <h1 className="mt-4 text-2xl leading-snug font-bold tracking-[-0.01em] lg:text-[2rem]">{title}</h1>
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/20 pt-5 lg:grid-cols-4">
          {stats.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-[0.9375rem] text-white/80">{label}</dt>
              <dd className="mt-0.5 text-2xl font-bold tracking-tight">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

/** 이야기가 바뀌는 곳의 제목. 상자들을 한 무리로 묶는다. */
export function GroupTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mt-8 mb-3 flex min-h-11 items-end justify-between gap-3 px-1 lg:mt-10">
      <h2 className="text-xl font-bold tracking-[-0.01em]">{children}</h2>
      {aside}
    </div>
  )
}
