import type { ReactNode } from 'react'
import type { Forecast, GameRef } from '../api/types'
import { formatDateTime, formatNumber } from '../lib/format'
import { Matchup, TeamLogos } from './Matchup'

interface Props {
  game: GameRef
  forecast: Forecast | null
  children: ReactNode
}

/** 외야석이 열린 경기. 팬과 사장님 화면이 함께 쓴다. */
export function ReplayBoard({ game, forecast, children }: Props) {
  return (
    <section>
      <div className="flex items-center gap-3">
        <TeamLogos game={game} />
        <div>
          <h2 className="text-lg leading-snug font-bold">
            <Matchup game={game} />
          </h2>
          <p className="text-[0.9375rem] text-muted">{formatDateTime(game.start_at)}</p>
        </div>
      </div>
      {forecast?.is_overflow && <Overflow forecast={forecast} />}
      <div className="mt-6">{children}</div>
    </section>
  )
}

/** 구장에 들어가는 사람과 넘치는 사람을 길이로 견준다. */
function Overflow({ forecast }: { forecast: Forecast }) {
  const inside = forecast.attendance - forecast.overflow
  return (
    <div className="mt-5">
      <div aria-hidden="true" className="flex h-16 gap-[3px]">
        <span className="rounded bg-chalk-deep" style={{ flex: inside }} />
        <span className="rounded bg-ink" style={{ flex: forecast.overflow }} />
      </div>
      <p className="mt-2.5 flex justify-between text-[0.9375rem] text-muted">
        <span>구장에 {formatNumber(inside)}명</span>
        <strong className="text-ink">못 들어가는 {formatNumber(forecast.overflow)}명</strong>
      </p>
    </div>
  )
}
