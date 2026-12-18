import { Fragment, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { useSendMessage, useTalk } from '../api/queries'
import type { Inning, Talk, TalkMessage } from '../api/types'
import { Composer } from '../components/Composer'
import { JoinDialog } from '../components/JoinDialog'
import { TeamLogo } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { Button } from '../components/ui'
import { useFan } from '../lib/fan'
import { formatTime } from '../lib/format'
import { halfLabel, useReveal } from '../lib/replay'
import { isAtBottom, scrollToBottom } from '../lib/scroll'

/** 채팅 글 길이(R-LIVE-02) */
const MAX_LENGTH = 100

/** S-14 경기 하나의 오픈톡. 읽는 것은 누구나, 쓰는 것은 참가한 뒤에 한다. 점수판은 맨 위 줄에 붙어 있다. */
export function TalkPage() {
  const { roomId = '' } = useParams()
  const talk = useTalk(roomId)
  return talk.data ? <Conversation roomId={roomId} talk={talk.data} /> : <Pending {...talk} />
}

function Conversation({ roomId, talk: { room, messages } }: { roomId: string; talk: Talk }) {
  const send = useSendMessage(roomId)
  const fan = useFan()
  const [isJoining, setIsJoining] = useState(false)
  const { now, shown } = useReveal(room)
  const list = shown(messages)
  const wasAtBottom = useRef(true)

  // 맨 아래를 보고 있을 때만 새 말을 따라 내려간다. 위를 읽는 사람은 그대로 둔다.
  useEffect(() => {
    if (wasAtBottom.current || list.at(-1)?.is_mine) scrollToBottom()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 말이 늘었을 때만 움직인다
  }, [list.length])
  useEffect(() => {
    const read = () => {
      wasAtBottom.current = isAtBottom()
    }
    // 폰에서는 창이, PC에서는 폰 모양 틀이 스크롤되어 둘 다 잡으려고 내려오는 길에서 듣는다.
    document.addEventListener('scroll', read, { capture: true, passive: true })
    return () => document.removeEventListener('scroll', read, { capture: true })
  }, [])

  return (
    <>
      {list.length === 0 && <p className="my-auto py-16 text-center text-muted">아직 올라온 글이 없어요</p>}
      <ul aria-live="polite" className="grid gap-1 pb-4">
        {list.map((message, i) => {
          const isNewHalf =
            message.number !== null &&
            (list[i - 1]?.number !== message.number || list[i - 1]?.half !== message.half)
          return (
            <Fragment key={message.id}>
              {isNewHalf && <HalfLine message={message} innings={room.innings} teams={room.game} />}
              <Bubble message={message} previous={isNewHalf ? undefined : list[i - 1]} />
            </Fragment>
          )
        })}
      </ul>
      {fan ? (
        <Composer
          label="메시지 쓰기"
          maxLength={MAX_LENGTH}
          isPending={send.isPending}
          error={send.error}
          onSend={(text) => send.mutateAsync({ text, number: now?.number ?? null, half: now?.half ?? null })}
          leading={
            <button
              type="button"
              aria-label={`내 별명 바꾸기, 지금 ${fan.name}`}
              onClick={() => setIsJoining(true)}
              className="shrink-0"
            >
              <TeamLogo team={fan.team} className="size-11" />
            </button>
          }
        />
      ) : (
        <div className="above-nav sticky -mx-6 mt-auto border-t border-rule bg-white px-4 py-2.5">
          <Button onClick={() => setIsJoining(true)} className="min-h-12! w-full">
            참가하기
          </Button>
        </div>
      )}
      {isJoining && <JoinDialog game={room.game} onClose={() => setIsJoining(false)} />}
    </>
  )
}

interface HalfLineProps {
  message: TalkMessage
  innings: Inning[] | null
  teams: { home: string; away: string }
}

/** 회가 바뀌는 곳. 점수가 났으면 함께 적는다. */
function HalfLine({ message: { number, half }, innings, teams }: HalfLineProps) {
  if (number === null || half === null) return null
  const side = half === 'top' ? 'away' : 'home'
  const runs = innings?.find((inning) => inning.number === number)?.[side]
  return (
    <li className="mt-4 text-center text-sm text-muted">
      {halfLabel(number, half)}
      {runs ? (
        <strong className="text-accent">
          , {teams[side]} {runs}점
        </strong>
      ) : null}
    </li>
  )
}

/** 같은 사람이 이어서 한 말은 이름을 한 번만 쓴다. */
function Bubble({ message, previous }: { message: TalkMessage; previous?: TalkMessage }) {
  const { name, team, text, sent_at, is_mine } = message
  const isSame = previous?.name === name && previous.is_mine === is_mine && previous.team === team
  const time = sent_at && (
    <time className="shrink-0 text-xs text-muted">{formatTime(sent_at)}</time>
  )

  if (is_mine) {
    return (
      <li className={`flex items-end justify-end gap-1.5 pl-14 ${isSame ? '' : 'mt-3'}`}>
        {time}
        <p className="rounded-2xl rounded-br-md bg-accent px-3.5 py-2 text-base text-white">{text}</p>
      </li>
    )
  }
  return (
    <li className={`flex gap-2 pr-10 ${isSame ? '' : 'mt-3'}`}>
      {isSame ? <span className="w-9 shrink-0" /> : <TeamLogo team={team ?? name} className="size-9" />}
      <div className="min-w-0">
        {!isSame && <p className="mb-1 text-sm text-soft">{name}</p>}
        <div className="flex items-end gap-1.5">
          <p className="rounded-2xl rounded-tl-md bg-chalk px-3.5 py-2 text-base">{text}</p>
          {time}
        </div>
      </div>
    </li>
  )
}
