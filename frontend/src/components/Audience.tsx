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
 * 앞으로 2주 잠실 경기의 예상 관중. 대체구장의 좌석을 넘는 만큼을 주황으로 칠한다. 몇 명이 표를 못 구하는지는 쓰지 않는다. 사장님과 서울시가 함께 본다.
 * 막대를 누르면 그 경기의 대진과 알맞은 자리가 옆에 나온다.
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
      className={`@container ${className ?? ''}`}
      aside={
        <span className="flex gap-4 text-sm">
          {seats && (
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="w-4 border-t border-dashed border-ink" />
              구장 {formatNumber(seats)}석
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-[3px] bg-over" />
            좌석을 넘는 관중
          </span>
        </span>
      }
    >
      <div className="grid gap-x-8 gap-y-5 @xl:grid-cols-[1fr_13.5rem]">
        <Columns
          cap={seats}
          selected={chosen.id}
          onSelect={setPicked}
          columns={games.map(({ id, start_at, home, away, forecast }) => ({
            key: id,
            label: `${Number(start_at.slice(5, 7))}/${Number(start_at.slice(8, 10))}`,
            value: forecast.attendance,
            text: `${(forecast.attendance / 10_000).toFixed(1)}만`,
            tip: (
              <>
                <strong className="block">
                  {home} 대 {away}
                </strong>
                {formatNumber(forecast.attendance)}명
              </>
            ),
          }))}
        />
        <div aria-live="polite" className="border-rule max-@xl:border-t max-@xl:pt-4 @xl:border-l @xl:pl-8">
          <div className="flex items-center gap-3 @xl:block">
            <TeamLogos game={chosen} />
            <p className="leading-snug @xl:mt-3">
              <Matchup isMarked game={chosen} className="block font-bold whitespace-nowrap" />
              <span className="block text-sm whitespace-nowrap text-muted">{formatDateTime(chosen.start_at)}</span>
            </p>
          </div>
          <dl className="mt-3 grid gap-y-2 @xl:mt-5">
            <Row label="예상 관중" value={`${formatNumber(chosen.forecast.attendance)}명`} />
            {seats && <Row label="구장 좌석" value={`${formatNumber(seats)}석`} />}
            <Row
              label={wantedOf ? '우리 가게에 알맞은' : '골목에 알맞은'}
              value={wanted ? `${formatNumber(wanted)}자리` : '평소대로'}
            />
          </dl>
        </div>
      </div>
    </Panel>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-sm whitespace-nowrap text-muted">{label}</dt>
      <dd className="font-bold whitespace-nowrap">{value}</dd>
    </div>
  )
}
