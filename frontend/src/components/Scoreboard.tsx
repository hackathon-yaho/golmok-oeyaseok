import type { TalkRoom } from '../api/types'
import { formatDateTime } from '../lib/format'
import { useReveal } from '../lib/replay'
import { TeamLogo } from './Matchup'

/** 오픈톡 목록 맨 위의 두 팀과 점수. 짙은 바탕에 놓는다. */
export function Scoreboard({ room }: { room: TalkRoom }) {
  const { game, status } = room
  const { label, score } = useReveal(room)
  return (
    <section>
      <p className="flex items-center justify-center gap-2 text-[0.9375rem] font-semibold">
        {status === 'playing' ? (
          <>
            <span className="size-2 rounded-full bg-[#ff8f85] motion-safe:animate-pulse" />
            지금 경기 중{label && `, ${label}`}
          </>
        ) : status === 'after' ? (
          '경기 끝'
        ) : (
          '다가오는 경기'
        )}
      </p>
      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center text-center">
        <Team name={game.home} />
        {score ? (
          <p className="px-2 text-4xl font-bold">
            {score.home} : {score.away}
          </p>
        ) : (
          <p className="px-2 font-semibold">{formatDateTime(game.start_at)}</p>
        )}
        <Team name={game.away} />
      </div>
    </section>
  )
}

function Team({ name }: { name: string }) {
  return (
    <div className="grid justify-items-center gap-1.5 font-semibold">
      <TeamLogo team={name} className="size-16" />
      {name}
    </div>
  )
}
