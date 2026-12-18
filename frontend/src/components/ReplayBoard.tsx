import type { ReactNode } from 'react'
import type { Forecast, GameRef } from '../api/types'
import { formatDateTime, formatNumber } from '../lib/format'
import { CrowdDots } from './CrowdDots'
import { Matchup } from './Matchup'
import { Panel, Tag } from './ui'

interface Props {
  game: GameRef
  forecast: Forecast | null
  children: ReactNode
}

/** 외야석이 열린 경기. 팬과 사장님 화면이 함께 쓴다. */
export function ReplayBoard({ game, forecast, children }: Props) {
  return (
    <Panel className="p-5 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-muted">{formatDateTime(game.start_at)}</p>
        <Tag tone="good">외야석 열림</Tag>
      </div>
      <h2 className="mt-0.5 text-2xl font-bold">
        <Matchup game={game} />
      </h2>
      {forecast?.is_overflow && (
        <>
          <p className="mt-4">
            <strong className="text-lg text-grass-dark">{formatNumber(forecast.overflow)}명</strong>이
            표를 못 구할 것으로 보입니다
          </p>
          <div className="mt-3">
            <CrowdDots forecast={forecast} />
          </div>
          <p className="mt-2 flex justify-between text-sm text-muted">
            <span>예상 관중 {formatNumber(forecast.attendance)}명</span>
            <span>점 하나에 100명</span>
          </p>
        </>
      )}
      <div className="mt-5">{children}</div>
    </Panel>
  )
}
