import type { ReactNode } from 'react'
import type { GameRef, Side } from '../api/types'

type Teams = Pick<GameRef, 'home' | 'away'>

/** 대진. 원정팀을 앞에 쓴다. */
export function Matchup({ game, className = '' }: { game: Teams; className?: string }) {
  return (
    <span className={className}>
      {game.away} <span className="font-sans text-[max(0.6em,0.75rem)] font-medium opacity-70">vs</span>{' '}
      {game.home}
    </span>
  )
}

interface SideFlagProps {
  side: Side
  className?: string
  children: ReactNode
}

/** 구역을 알리는 깃발. 색은 홈과 원정만 가른다. 팀별 색과 로고는 정해지지 않았다(U-13). */
export function SideFlag({ side, className = 'text-sm', children }: SideFlagProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold ${side === 'home' ? 'text-home' : 'text-away'} ${className}`}
    >
      <svg viewBox="0 0 12 14" aria-hidden="true" className="h-[0.95em] shrink-0">
        <path d="M1.2 0v14" stroke="currentColor" strokeWidth="1.6" />
        <path d="M2 1l9 3.2L2 7.6z" fill="currentColor" />
      </svg>
      <span>{children}</span>
    </span>
  )
}
