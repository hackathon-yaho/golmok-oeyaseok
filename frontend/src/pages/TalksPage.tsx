import { Link } from 'react-router'
import { useReservations, useTalks } from '../api/queries'
import type { TalkRoom } from '../api/types'
import { ChevronIcon } from '../components/icons'
import { LiveCard } from '../components/LiveNow'
import { Matchup, TeamLogos } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { Scoreboard } from '../components/Scoreboard'
import { formatDateTime } from '../lib/format'
import { useSelectedId } from '../lib/selected'

/** 커뮤니티의 오픈톡. 오른쪽 위에서 고른 경기를 크게, 다른 경기를 아래에 둔다. */
export function TalksPage() {
  const talks = useTalks()
  const { data: mine } = useReservations()
  const selectedId = useSelectedId()
  if (!talks.data) return <Pending {...talks} />

  const main = talks.data.find(({ game }) => game.id === selectedId) ?? talks.data[0]
  const others = talks.data
    .filter((room) => room !== main)
    .toSorted((a, b) => Date.parse(a.game.start_at) - Date.parse(b.game.start_at))
  const isMine = mine?.reservations.some(
    ({ game, status }) => game.id === main.game.id && !['canceled', 'no_show'].includes(status),
  )

  return (
    <>
      <MainRoom room={main} isMine={Boolean(isMine)} />
      <LiveCard />
      {others.length > 0 && (
        <>
          <h2 className="mt-6 mb-2 px-1 text-[0.9375rem] font-semibold text-soft">다른 경기</h2>
          <ul className="card px-4">
            {others.map((room) => (
              <li key={room.game.id} className="border-rule not-first:border-t">
                <Link to={`/community/talk/${room.game.id}`} className="flex items-center gap-3 py-3.5">
                  <TeamLogos game={room.game} />
                  <span className="min-w-0 flex-1">
                    <Matchup game={room.game} className="block font-semibold" />
                    <span className="block text-[0.9375rem] text-muted">
                      {room.place} {stateOf(room)}
                    </span>
                  </span>
                  <span className="text-[0.9375rem] text-muted">{room.online_count}명</span>
                  <ChevronIcon className="-mx-1 size-5 shrink-0 text-faint" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

/** 경기가 어디까지 갔는지 한마디로 */
function stateOf({ inning, score, status, game }: TalkRoom): string {
  if (score === null) return formatDateTime(game.start_at)
  return `${status === 'after' ? '끝' : inning} ${score.home}:${score.away}`
}

function MainRoom({ room, isMine }: { room: TalkRoom; isMine: boolean }) {
  return (
    <section className="mt-2 rounded-2xl bg-linear-to-b from-[#0a3527] to-accent p-5 text-white">
      <Scoreboard room={room} />
      <Link
        to={`/community/talk/${room.game.id}`}
        className="mt-5 flex min-h-13 items-center justify-center rounded-xl bg-white font-bold text-accent-deep transition-transform active:scale-[0.98]"
      >
        {isMine ? '내가 보는 경기, ' : ''}
        {room.online_count}명과 이야기하기
      </Link>
    </section>
  )
}
