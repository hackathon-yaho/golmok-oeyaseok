import type { ReactNode } from 'react'
import { useGames } from '../api/queries'
import type { Forecast, Game } from '../api/types'
import { formatDateTime } from '../lib/format'
import { Notice } from './Notice'

interface Props {
  /** 예보가 나온 경기에 보일 것. 역할마다 다르다. */
  children: (forecast: Forecast, game: Game) => ReactNode
}

export function GameList({ children }: Props) {
  const { data: games, error } = useGames()

  if (error) return <Notice>{error.message}</Notice>
  if (!games) return <Notice>불러오는 중</Notice>
  if (games.length === 0) return <Notice>앞으로 2주 안에 경기가 없습니다.</Notice>

  return (
    <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {games.map((game) => (
        <li
          key={game.id}
          className="rounded-xl border border-night/10 bg-white p-4 data-[replay=true]:border-field"
          data-replay={game.is_replay}
        >
          <p className="text-sm text-night/70">{formatDateTime(game.start_at)}</p>
          <p className="mt-1 text-lg font-semibold">
            {game.away} vs {game.home}
          </p>
          <div className="mt-2">
            {game.forecast ? (
              children(game.forecast, game)
            ) : (
              <p className="text-night/60">예보가 아직 나오지 않았습니다.</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
