import type { ReactNode } from 'react'
import type { GameRef } from '../api/types'
import { formatDate, formatTime } from '../lib/format'
import { Matchup } from './Matchup'

/** 외야석을 열지 않는 경기 한 줄. 예보만 보인다. */
export function GameRow({ game, children }: { game: GameRef; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-1 border-rule px-4 py-3.5 not-first:border-t sm:px-5">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">
          {formatDate(game.start_at)} {formatTime(game.start_at)}
        </p>
        <Matchup game={game} className="text-[1.0625rem] font-semibold" />
      </div>
      {children}
    </li>
  )
}
