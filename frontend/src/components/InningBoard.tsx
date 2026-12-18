import { useTalk } from '../api/queries'
import type { TalkRoom } from '../api/types'
import { useReveal } from '../lib/replay'

/** 오픈톡 위에 붙는 이닝별 점수(S-14). 한 회씩 펼쳐지고, 이닝별 점수가 없는 경기에는 없다. */
export function InningBoard({ roomId }: { roomId: string }) {
  const { data: talk } = useTalk(roomId)
  return talk?.room.innings && talk.room.status !== 'before' ? <Board room={talk.room} /> : null
}

function Board({ room }: { room: TalkRoom }) {
  const { now, score, innings } = useReveal(room)
  if (!innings || !score) return null

  // 중계 화면처럼 먼저 공격하는 원정팀을 위에 쓴다.
  const rows = [
    { side: 'away', half: 'top', team: room.game.away },
    { side: 'home', half: 'bottom', team: room.game.home },
  ] as const
  return (
    <table className="mx-6 mb-2 w-[calc(100%-3rem)] table-fixed text-center text-[0.9375rem] tabular-nums">
      <caption className="sr-only">이닝별 점수</caption>
      <thead className="text-xs text-muted">
        <tr>
          <th scope="col" className="w-13">
            <span className="sr-only">팀</span>
          </th>
          {innings.map(({ number }) => (
            <th
              key={number}
              scope="col"
              className={`py-1 font-medium ${number === now?.number ? 'text-accent' : ''}`}
            >
              {number}
            </th>
          ))}
          <th scope="col" className="w-9 font-medium">
            합
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ side, half, team }) => (
          <tr key={side}>
            <th scope="row" className="truncate py-0.5 text-left font-semibold">
              {team}
            </th>
            {innings.map((inning) => (
              <td
                key={inning.number}
                className={
                  inning.number === now?.number && half === now.half
                    ? 'rounded-md bg-accent-soft font-bold text-accent-deep'
                    : inning[side]
                      ? 'font-semibold'
                      : 'text-muted'
                }
              >
                {inning[side]}
              </td>
            ))}
            <td className="text-lg font-bold">{score[side]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
