import type { ReactNode } from 'react'
import { useDemo } from '../api/queries'
import type { GameRef } from '../api/types'
import { formatDateTime, formatUntil } from '../lib/format'
import { isStarted } from '../lib/seats'
import { Matchup, TeamLogos } from './Matchup'

/** 관리 화면 맨 위. 어느 경기의 숫자인지와 그 경기가 언제인지 보인다. */
export function GameTitle({ title, game }: { title: ReactNode; game: GameRef }) {
  const { data: demo } = useDemo()
  if (!demo) return null
  const state =
    demo.scene === 'next_day'
      ? '경기 끝'
      : isStarted(game, demo.now)
        ? '지금 경기 중'
        : `경기까지 ${formatUntil(game.start_at, demo.now)}`
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <h1 className="text-2xl leading-snug font-bold tracking-[-0.01em] lg:text-[1.75rem]">{title}</h1>
      <div className="flex items-center gap-3">
        <TeamLogos game={game} />
        <p className="leading-snug">
          <Matchup game={game} className="block font-semibold" />
          <span className="block text-[0.9375rem] text-muted">
            {formatDateTime(game.start_at)}, <strong className="font-semibold text-ink">{state}</strong>
          </span>
        </p>
      </div>
    </div>
  )
}
