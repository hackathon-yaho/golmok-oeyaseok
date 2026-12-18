import { useState } from 'react'
import { useDemo, useGames } from '../api/queries'
import { formatDateTime, formatNumber } from '../lib/format'
import { Columns } from './Charts'
import { Matchup, TeamLogos } from './Matchup'
import { Panel } from './Panel'

interface Props {
  className?: string
  /** 사장님 화면이면 그 경기에 우리 가게가 내놓기 알맞은 자리. 없으면 골목 전체의 것을 쓴다 */
  wantedOf?: (gameId: string) => number | undefined
}

/**
 * 앞으로 2주 잠실 경기의 예상 관중. 점선은 대체구장에 들어가는 사람 수다. 사장님과 서울시가 함께 본다.
 * 막대를 누르면 그 경기의 대진과 알맞은 자리가 아래에 나온다.
 */
export function Audience({ className, wantedOf }: Props) {
  const { data } = useGames()
  const { data: demo } = useDemo()
  const [picked, setPicked] = useState<string>()
  const games = (data ?? []).flatMap(({ forecast, ...game }) => (forecast ? { ...game, forecast } : []))
  const chosen = games.find(({ id }) => id === (picked ?? demo?.replay_game.id)) ?? games.at(0)
  if (!chosen) return null

  // 구장의 좌석 수는 넘치는 경기의 예보에서 읽는다.
  const over = games.find(({ forecast }) => forecast.is_overflow)?.forecast
  const seats = over && over.attendance - over.overflow
  const wanted = wantedOf ? wantedOf(chosen.id) : chosen.forecast.recommended_seats
  return (
    <Panel
      title="앞으로 경기 예상 관중"
      className={className}
      aside={
        seats && (
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="w-5 border-t-2 border-dashed border-ink/70" />
            구장 {formatNumber(seats)}석
          </span>
        )
      }
    >
      <Columns
        line={seats}
        selected={chosen.id}
        onSelect={setPicked}
        columns={games.map(({ id, start_at, home, away, forecast }) => ({
          key: id,
          label: `${Number(start_at.slice(5, 7))}/${Number(start_at.slice(8, 10))}`,
          value: forecast.attendance,
          text: `${(forecast.attendance / 10_000).toFixed(1)}만`,
          tip: (
            <>
              <strong className="block">{formatNumber(forecast.attendance)}명</strong>
              {home} 대 {away}
            </>
          ),
        }))}
      />
      <div aria-live="polite" className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-ground px-4 py-3">
        <span className="mr-auto flex items-center gap-3">
          <TeamLogos game={chosen} />
          <span className="leading-snug">
            <Matchup isMarked game={chosen} className="block font-semibold whitespace-nowrap" />
            <span className="block text-sm whitespace-nowrap text-muted">{formatDateTime(chosen.start_at)}</span>
          </span>
        </span>
        <dl className="flex gap-6">
          <div>
            <dt className="text-sm text-muted">예상 관중</dt>
            <dd className="text-lg font-bold">{formatNumber(chosen.forecast.attendance)}명</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">{wantedOf ? '우리 가게에 알맞은' : '골목에 알맞은'}</dt>
            <dd className="text-lg font-bold">{wanted ? `${formatNumber(wanted)}자리` : '평소대로'}</dd>
          </div>
        </dl>
      </div>
    </Panel>
  )
}
