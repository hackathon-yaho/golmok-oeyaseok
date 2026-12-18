import { useState } from 'react'
import { useDemo, useGames } from '../api/queries'
import type { Game } from '../api/types'
import { formatDay, formatDateTime } from '../lib/format'
import { isStarted } from '../lib/seats'
import { pickGame, useSelectedGame } from '../lib/selected'
import { Scenes } from './DemoPanel'
import { Dialog } from './Dialog'
import { DownIcon } from './icons'
import { Matchup, TeamLogo, TeamLogos } from './Matchup'
import { Pending } from './Notice'

/**
 * S-03 경기 고르기. 팬 화면 오른쪽 위에서 지금 보는 경기를 보이고, 누르면 앞으로의 경기를 고른다.
 * 시연 시계(S-02)도 이 창 아래에 있다. 고른 경기는 홈, 예약, 오픈톡에 함께 쓰인다.
 */
export function GameButton({ isOnImage = false }: { isOnImage?: boolean }) {
  const { data: demo } = useDemo()
  const game = useSelectedGame()
  const [isOpen, setIsOpen] = useState(false)
  const close = () => setIsOpen(false)
  if (!game) return null
  return (
    <>
      <button
        type="button"
        aria-label={`경기 고르기, 지금 ${game.home} 대 ${game.away} ${formatDateTime(game.start_at)}`}
        onClick={() => setIsOpen(true)}
        className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full py-1 pr-2 pl-1.5 text-sm font-semibold ${isOnImage ? 'bg-black/35 text-white' : 'bg-accent-soft text-accent-deep'}`}
      >
        <span className="flex">
          <TeamLogo team={game.home} className="size-7 text-ink" />
          <TeamLogo team={game.away} className="-ml-1.5 size-7 text-ink" />
        </span>
        {formatDay(game.start_at)}
        <DownIcon className="size-4" />
      </button>
      {isOpen && (
        <Dialog title="어떤 경기를 볼까요?" onClose={close}>
          <Games
            selectedId={game.id}
            onPick={(id) => {
              pickGame(id)
              close()
            }}
          />
          <h3 className="mt-4 flex items-baseline justify-between gap-3 border-t border-rule pt-4 text-[0.9375rem] font-semibold text-soft">
            시간 옮기기
            {demo && (
              <time dateTime={demo.now} className="font-normal text-muted">
                지금 {formatDateTime(demo.now)}
              </time>
            )}
          </h3>
          <Scenes isCompact onMoved={close} />
        </Dialog>
      )}
    </>
  )
}

interface GamesProps {
  selectedId: string
  onPick: (gameId: string) => void
}

/** 처음에 보이는 다른 경기의 수. 아래의 시간 옮기기가 밀려나지 않게 나머지는 접는다. */
const FOLDED = 3

/** 예약을 받는 경기를 먼저, 나머지는 날짜 순서로 보인다. */
function Games({ selectedId, onPick }: GamesProps) {
  const games = useGames()
  const [isOpen, setIsOpen] = useState(false)
  if (!games.data) return <Pending {...games} />
  if (games.data.length === 0) return <p className="py-4 text-muted">앞으로 2주 안에 경기가 없어요.</p>
  const others = games.data.filter(({ is_replay }) => !is_replay)
  // 접힌 경기를 골라 두었으면 펼쳐 둔다.
  const isAll = isOpen || others.slice(FOLDED).some(({ id }) => id === selectedId)
  const groups = [
    { name: '골목 자리가 열린 경기', list: games.data.filter(({ is_replay }) => is_replay) },
    { name: '다른 경기', list: isAll ? others : others.slice(0, FOLDED) },
  ]
  return (
    <>
      {groups.map(
        ({ name, list }) =>
          list.length > 0 && (
            <section key={name} className="mt-3 first-of-type:mt-0">
              <h3 className="text-[0.9375rem] font-semibold text-soft">{name}</h3>
              <ul className="-mx-3 mt-1">
                {list.map((game) => (
                  <li key={game.id}>
                    <button
                      type="button"
                      aria-pressed={game.id === selectedId}
                      onClick={() => onPick(game.id)}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-chalk aria-pressed:bg-accent-soft"
                    >
                      <TeamLogos game={game} />
                      <span className="min-w-0 flex-1">
                        <Matchup isMarked game={game} className="block font-semibold" />
                        <span className="block text-[0.9375rem] text-muted">{formatDateTime(game.start_at)}</span>
                      </span>
                      <Outlook game={game} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      {!isAll && others.length > FOLDED && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="mt-1 min-h-11 w-full rounded-xl text-[0.9375rem] font-semibold text-soft hover:bg-chalk"
        >
          경기 {others.length - FOLDED}개 더 보기
        </button>
      )}
    </>
  )
}

/** 예약을 받는 경기인지, 아니면 표가 모자랄지 */
function Outlook({ game }: { game: Game }) {
  const { data: demo } = useDemo()
  if (demo && isStarted(game, demo.now)) return <span className="shrink-0 text-[0.9375rem] text-muted">경기 중</span>
  if (game.is_replay) return <strong className="shrink-0 text-[0.9375rem] text-accent">예약 중</strong>
  if (!game.forecast) return null
  return (
    <span className="shrink-0 text-[0.9375rem] text-muted">{game.forecast.is_overflow ? '매진 예상' : '표 여유'}</span>
  )
}
