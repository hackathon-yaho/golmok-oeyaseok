import { useState } from 'react'
import { useCheer, useCheers } from '../api/queries'
import type { Cheers, Side } from '../api/types'
import { CheckIcon } from '../components/icons'
import { Place, TeamLogo } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { ErrorText } from '../components/ui'
import { formatDateTime, formatNumber } from '../lib/format'
import { useSelectedId } from '../lib/selected'

/** S-15 커뮤니티의 응원. 고른 경기의 두 팀이 겨루고, 아래에서 구단끼리 순위를 다툰다. */
export function CheerPage() {
  const cheers = useCheers(useSelectedId())
  if (!cheers.data) return <Pending {...cheers} />

  const { game, mine, ranking } = cheers.data
  const myTeam = mine && game[mine]
  // 수가 같으면 순위도 같다.
  const rankOf = (count: number) => 1 + ranking.filter((other) => other.count > count).length
  return (
    <>
      <Battle key={game.id} cheers={cheers.data} />
      <h2 className="mt-6 mb-2 px-1 text-[0.9375rem] font-semibold text-soft">구단 응원 순위</h2>
      <ol className="card px-4 py-1">
        {ranking.map(({ team, count }) => (
          <li
            key={team}
            className={`grid grid-cols-[1.5rem_auto_3.5rem_1fr_auto] items-center gap-3 border-rule py-2.5 not-first:border-t ${team === myTeam ? 'font-bold' : ''}`}
          >
            <span className={`text-center text-lg font-bold ${rankOf(count) <= 3 ? 'text-accent' : 'text-muted'}`}>
              {rankOf(count)}
            </span>
            <TeamLogo team={team} className="size-9" />
            <span className="truncate">{team}</span>
            <span aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-chalk-deep">
              <span
                className={`block h-full rounded-full transition-[width] duration-500 ${team === myTeam ? 'bg-accent' : 'bg-faint'}`}
                style={{ width: `${(count / ranking[0].count) * 100}%` }}
              />
            </span>
            <span className="text-right text-[0.9375rem]">{formatNumber(count)}</span>
          </li>
        ))}
      </ol>
    </>
  )
}

function Battle({ cheers }: { cheers: Cheers }) {
  const { game, home, away, mine } = cheers
  const cheer = useCheer(game.id)
  // 방금 누른 팀. 숫자 위에 +1을 띄운다.
  const [popped, setPopped] = useState<Side>()

  const press = (side: Side) => {
    if (side === mine) return
    cheer.mutate(side, { onSuccess: () => setPopped(side) })
  }
  const rankOf = (count: number, other: number) => (count === other ? '공동 1위' : count > other ? '1위' : '2위')

  return (
    <section className="card mt-2 px-4 pt-5 pb-4">
      <p className="text-center text-[0.9375rem] text-muted">{formatDateTime(game.start_at)}</p>
      <h2 className="mt-0.5 text-center text-xl font-bold">{mine ? `${game[mine]} 응원 중` : '어느 팀을 응원하세요?'}</h2>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <TeamButton
          team={game.home}
          side="home"
          count={home}
          rank={rankOf(home, away)}
          isMine={mine === 'home'}
          isPopped={popped === 'home'}
          disabled={cheer.isPending}
          onPress={() => press('home')}
        />
        <TeamButton
          team={game.away}
          side="away"
          count={away}
          rank={rankOf(away, home)}
          isMine={mine === 'away'}
          isPopped={popped === 'away'}
          disabled={cheer.isPending}
          onPress={() => press('away')}
        />
      </div>
      <div aria-hidden="true" className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        <span
          className={`transition-[width] duration-500 ${home >= away ? 'bg-accent' : 'bg-faint'}`}
          style={{ width: `${(home / (home + away)) * 100}%` }}
        />
        <span className={`flex-1 ${away >= home ? 'bg-accent' : 'bg-faint'}`} />
      </div>
      <ErrorText error={cheer.error} />
      <p className="mt-3 text-center text-sm text-muted">한 사람이 한 번만 응원할 수 있어요. 팀은 바꿀 수 있어요.</p>
    </section>
  )
}

interface TeamButtonProps {
  team: string
  side: Side
  count: number
  rank: string
  isMine: boolean
  isPopped: boolean
  disabled: boolean
  onPress: () => void
}

function TeamButton({ team, side, count, rank, isMine, isPopped, disabled, onPress }: TeamButtonProps) {
  const isFirst = rank !== '2위'
  return (
    <button
      type="button"
      aria-pressed={isMine}
      aria-label={`${team} 응원하기, ${formatNumber(count)}명, ${rank}`}
      disabled={disabled}
      onClick={onPress}
      className="grid justify-items-center gap-2 rounded-2xl border-2 border-transparent bg-chalk px-2 pt-3 pb-2.5 transition-[background-color,transform,border-color] hover:bg-chalk-deep active:scale-[0.97] aria-pressed:border-accent aria-pressed:bg-accent-soft"
    >
      <span
        className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${isFirst ? 'bg-accent text-white' : 'bg-white text-muted'}`}
      >
        {rank}
      </span>
      <TeamLogo team={team} className="size-20" />
      <span className="flex items-center gap-1.5 text-lg font-bold">
        {team} <Place side={side} />
      </span>
      <span className="relative text-3xl leading-none font-bold tracking-tight">
        {formatNumber(count)}
        {isPopped && (
          <span key={count} aria-hidden="true" className="absolute -top-3 -right-7 animate-plus text-xl text-accent">
            +1
          </span>
        )}
      </span>
      <span
        className={`mt-1 flex min-h-10 w-full items-center justify-center gap-1 rounded-xl text-[0.9375rem] font-semibold ${isMine ? 'text-accent-deep' : 'bg-white'}`}
      >
        {isMine ? (
          <>
            <CheckIcon className="size-5" />
            응원했어요
          </>
        ) : (
          '응원하기'
        )}
      </span>
    </button>
  )
}
