import type { GameRef, Side } from '../api/types'
import { logoOf } from '../lib/teams'

type Teams = Pick<GameRef, 'home' | 'away'>

/** 구단 로고. 팀 이름이 늘 옆에 있어 따로 읽어 주지 않는다. 모르는 팀이면 이름의 첫 글자를 쓴다. */
export function TeamLogo({ team, className = 'size-10' }: { team: string; className?: string }) {
  const src = logoOf(team)
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-white shadow-[inset_0_0_0_1px_var(--color-rule)] ${className}`}
    >
      {src ? (
        <img src={src} alt="" className="size-[72%] object-contain" />
      ) : (
        <span className="text-sm font-semibold text-muted">{team.slice(0, 1)}</span>
      )}
    </span>
  )
}

export function TeamLogos({ game }: { game: Teams }) {
  return (
    <span className="flex shrink-0">
      <TeamLogo team={game.home} />
      <TeamLogo team={game.away} className="-ml-2 size-10" />
    </span>
  )
}

/** 홈팀인지 원정팀인지 */
export function Place({ side, className = 'bg-chalk-deep text-soft' }: { side: Side; className?: string }) {
  return (
    <span className={`inline-block rounded px-1.5 py-px align-middle text-xs leading-normal font-semibold ${className}`}>
      {side === 'home' ? '홈' : '원정'}
    </span>
  )
}

interface MatchupProps {
  game: Teams
  className?: string
  /** 팀마다 홈인지 원정인지 함께 쓴다 */
  isMarked?: boolean
}

/** 대진. 홈팀을 앞에 쓴다. */
export function Matchup({ game, className = '', isMarked = false }: MatchupProps) {
  return (
    <span className={className}>
      {game.home} {isMarked && <Place side="home" />} 대 {game.away} {isMarked && <Place side="away" />}
    </span>
  )
}
