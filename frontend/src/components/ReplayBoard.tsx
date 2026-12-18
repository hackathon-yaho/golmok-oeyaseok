import type { ReactNode } from 'react'
import type { Forecast, GameRef } from '../api/types'
import { formatDate, formatNumber, formatTime } from '../lib/format'
import { CrowdDots } from './CrowdDots'
import { Matchup } from './Matchup'
import { Tag } from './ui'

interface Props {
  game: GameRef
  forecast: Forecast | null
  /** 넘치는 인원 뒤에 이어지는 말 */
  caption: ReactNode
  children: ReactNode
}

/** 외야석이 열린 경기를 전광판처럼 크게 보인다. 팬과 사장님 화면이 함께 쓴다. */
export function ReplayBoard({ game, forecast, caption, children }: Props) {
  return (
    <section className="on-fence overflow-hidden rounded-xl bg-fence p-4 md:p-5 text-white md:p-7">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium text-white/85">
          {formatDate(game.start_at)} {formatTime(game.start_at)}
        </p>
        <Tag tone="line">외야석 열림</Tag>
      </div>
      <h2 className="mt-1 font-sign text-3xl leading-tight md:mt-2 md:text-5xl">
        <Matchup game={game} />
      </h2>
      {forecast && (
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2 md:mt-3 md:gap-x-3">
          <strong className="font-sign text-[2rem] leading-tight font-normal text-line md:text-5xl">
            {formatNumber(forecast.overflow)}명
          </strong>{' '}
          <span className="md:text-[1.0625rem]">{caption}</span>
        </p>
      )}
      {forecast?.is_overflow && (
        <div className="mt-3 md:mt-4">
          <CrowdDots forecast={forecast} onFence />
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 text-sm text-white/75">
            <span>예상 관중 {formatNumber(forecast.attendance)}명</span>
            <span>점 하나에 100명</span>
          </div>
        </div>
      )}
      <div className="mt-4 md:mt-5">{children}</div>
    </section>
  )
}
