import type { ReactNode } from 'react'
import type { GameRef } from '../api/types'
import { formatDateTime } from '../lib/format'
import { Matchup, TeamLogos } from './Matchup'

/** 경기 한 줄. 오른쪽에 예보나 할 일을 둔다. */
export function GameRow({ game, children }: { game: GameRef; children: ReactNode }) {
  return (
    <li className="flex min-h-17 items-center gap-3 border-rule py-3 not-first:border-t">
      <TeamLogos game={game} />
      <div className="min-w-0 flex-1">
        <Matchup game={game} className="block font-semibold" />
        <p className="text-[0.9375rem] text-muted">{formatDateTime(game.start_at)}</p>
      </div>
      {children}
    </li>
  )
}
