import type { GameRef, ReservableShop } from '../api/types'
import { useCongestion } from '../api/queries'
import { formatNumber } from '../lib/format'
import { fansOf } from '../lib/seats'
import { TeamLogo } from './Matchup'

interface Props {
  game: GameRef
  shops: ReservableShop[]
}

/** 골목에 어느 팀 팬이 얼마나 있는지 한 줄로. 첫 화면과 예약 탭이 함께 쓴다. */
export function FanBar({ game, shops }: Props) {
  const { home, away, unit } = fansOf(shops)
  const total = home + away
  if (total === 0) return null
  return (
    <div>
      <div className="flex items-center justify-between gap-3 font-semibold">
        <span className="flex items-center gap-2">
          <TeamLogo team={game.home} className="size-8" />
          {game.home} {formatNumber(home)}
          {unit}
        </span>
        <span className="flex items-center gap-2">
          {game.away} {formatNumber(away)}
          {unit}
          <TeamLogo team={game.away} className="size-8" />
        </span>
      </div>
      <div aria-hidden="true" className="mt-2.5 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        <span className="bg-accent" style={{ width: `${(home / total) * 100}%` }} />
        <span className="flex-1 bg-ink/75" />
      </div>
    </div>
  )
}

/** 경기 중에는 역이 얼마나 붐비는지 함께 본다. 받지 못하면 이 줄만 없다. */
export function StationCrowd() {
  const { data } = useCongestion()
  const station = data?.game_day.find(({ place }) => place === '잠실새내역')
  if (!station) return null
  return (
    <p className="mt-4 text-[0.9375rem] text-muted">
      지금 {station.place} <strong className="text-ink">{station.level}</strong>
    </p>
  )
}
