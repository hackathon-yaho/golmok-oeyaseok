import { useState } from 'react'
import { useGames } from '../api/queries'
import type { Game, GameRef } from '../api/types'
import { formatDateTime } from '../lib/format'
import { Dialog } from './Dialog'
import { DownIcon } from './icons'
import { Matchup, TeamLogos } from './Matchup'
import { Pending } from './Notice'

interface Props {
  game: GameRef
  onChange: (gameId: string) => void
}

/** S-03 경기 고르기. 예약 탭 맨 위에서 지금 보는 경기를 보이고, 누르면 앞으로의 경기를 고른다. */
export function GamePicker({ game, onChange }: Props) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-label={`경기 고르기, 지금 ${game.home} 대 ${game.away} ${formatDateTime(game.start_at)}`}
        onClick={() => setIsOpen(true)}
        className="-mx-4 -mt-2 flex min-h-14 items-center gap-2.5 border-b border-rule bg-white px-5 text-left hover:bg-side"
      >
        <TeamLogos game={game} />
        <Matchup game={game} className="min-w-0 flex-1 truncate font-semibold" />
        <span className="shrink-0 text-[0.9375rem] text-soft">{formatDateTime(game.start_at)}</span>
        <DownIcon className="-mr-1 size-5 shrink-0 text-muted" />
      </button>
      {isOpen && (
        <Dialog title="어떤 경기를 볼까요?" onClose={() => setIsOpen(false)}>
          <Games
            selectedId={game.id}
            onPick={(id) => {
              onChange(id)
              setIsOpen(false)
            }}
          />
        </Dialog>
      )}
    </>
  )
}

function Games({ selectedId, onPick }: { selectedId: string; onPick: (gameId: string) => void }) {
  const games = useGames()
  if (!games.data) return <Pending {...games} />
  if (games.data.length === 0) return <p className="py-6 text-muted">앞으로 2주 안에 경기가 없어요.</p>
  return (
    <ul className="-mx-3">
      {games.data.map((game) => (
        <li key={game.id}>
          <button
            type="button"
            aria-pressed={game.id === selectedId}
            onClick={() => onPick(game.id)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-chalk aria-pressed:bg-accent-soft"
          >
            <TeamLogos game={game} />
            <span className="min-w-0 flex-1">
              <Matchup game={game} className="block font-semibold" />
              <span className="block text-[0.9375rem] text-muted">{formatDateTime(game.start_at)}</span>
            </span>
            <Outlook game={game} />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** 자리를 여는 경기인지, 아니면 표가 모자랄지 */
function Outlook({ game: { is_replay, forecast } }: { game: Game }) {
  if (is_replay) return <strong className="shrink-0 text-[0.9375rem] text-accent">예약 열림</strong>
  if (!forecast) return null
  return (
    <span className="shrink-0 text-[0.9375rem] text-muted">{forecast.is_overflow ? '매진 예상' : '표 여유'}</span>
  )
}
