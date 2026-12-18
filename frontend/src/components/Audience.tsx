import { useGames } from '../api/queries'
import { formatNumber } from '../lib/format'
import { Columns } from './Charts'
import { Panel } from './Panel'

/** 앞으로 2주 잠실 경기의 예상 관중. 점선은 대체구장에 들어가는 사람 수다. 사장님과 서울시가 함께 본다. */
export function Audience({ className }: { className?: string }) {
  const { data } = useGames()
  const games = (data ?? []).flatMap(({ forecast, ...game }) => (forecast ? { ...game, forecast } : []))
  if (games.length === 0) return null

  // 구장의 좌석 수는 넘치는 경기의 예보에서 읽는다.
  const over = games.find(({ forecast }) => forecast.is_overflow)?.forecast
  const seats = over && over.attendance - over.overflow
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
        columns={games.map(({ id, start_at, home, away, forecast, is_replay }) => ({
          key: id,
          label: `${Number(start_at.slice(5, 7))}/${Number(start_at.slice(8, 10))}`,
          value: forecast.attendance,
          text: `${(forecast.attendance / 10_000).toFixed(1)}만`,
          title: `${home} 대 ${away}, ${formatNumber(forecast.attendance)}명`,
          isMain: is_replay,
        }))}
      />
    </Panel>
  )
}
