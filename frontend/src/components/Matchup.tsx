import type { GameRef } from '../api/types'

type Teams = Pick<GameRef, 'home' | 'away'>

const LOGOS: Record<string, string> = {
  LG: 'lg',
  두산: 'doosan',
  KT: 'kt',
  KIA: 'kia',
  한화: 'hanwha',
  삼성: 'samsung',
  롯데: 'lotte',
  NC: 'nc',
  SSG: 'ssg',
  키움: 'kiwoom',
}

/** 구단 로고. 팀 이름이 늘 옆에 있어 따로 읽어 주지 않는다. 모르는 팀이면 이름의 첫 글자를 쓴다. */
export function TeamLogo({ team, className = 'size-10' }: { team: string; className?: string }) {
  const file = LOGOS[team]
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-white shadow-[inset_0_0_0_1px_var(--color-rule)] ${className}`}
    >
      {file ? (
        <img src={`/logo/${file}.png`} alt="" className="size-[72%] object-contain" />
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

/** 대진. 홈팀을 앞에 쓴다. */
export function Matchup({ game, className = '' }: { game: Teams; className?: string }) {
  return (
    <span className={className}>
      {game.home} 대 {game.away}
    </span>
  )
}
