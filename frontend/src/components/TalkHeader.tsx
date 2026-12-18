import { useState } from 'react'
import { useTalk } from '../api/queries'
import type { TalkRoom } from '../api/types'
import { useReveal } from '../lib/replay'
import { Dialog } from './Dialog'
import { GuestsIcon } from './icons'
import { Matchup, TeamLogo } from './Matchup'

/** 오픈톡 맨 위. 어느 경기인지와 접속 중인 사람. 사람 수를 누르면 누가 있는지 보인다. */
export function TalkHeader({ roomId }: { roomId: string }) {
  const { data: talk } = useTalk(roomId)
  const [isOpen, setIsOpen] = useState(false)
  if (!talk) return null

  const { room, members } = talk
  return (
    <>
      <div className="min-w-0 flex-1 py-2">
        <h1 className="truncate text-lg leading-tight font-bold">
          <Matchup game={room.game} />
        </h1>
        <State room={room} />
      </div>
      <button
        type="button"
        aria-label={`접속 중인 사람 ${members.length}명 보기`}
        onClick={() => setIsOpen(true)}
        className="-mr-2 flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[0.9375rem] font-semibold hover:bg-chalk"
      >
        <GuestsIcon className="size-5" />
        {members.length}
      </button>
      {isOpen && (
        <Dialog title={`접속 중 ${members.length}명`} onClose={() => setIsOpen(false)}>
          <ul>
            {members.map(({ name, team, is_me }, i) => (
              <li key={i} className="flex min-h-13 items-center gap-3">
                <TeamLogo team={team ?? name} className="size-9" />
                <span className={is_me ? 'font-bold' : ''}>{name}</span>
                {is_me && <span className="text-sm text-muted">나</span>}
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </>
  )
}

/** 지금 몇 회인지. 이닝별 점수판이 따로 없는 경기는 점수까지 쓴다. */
function State({ room }: { room: TalkRoom }) {
  const { label, score, innings } = useReveal(room)
  if (!score) return null
  return (
    <p className="text-sm text-muted">
      {label ?? '경기 끝'} {!innings && `${score.home}:${score.away}`}
    </p>
  )
}
