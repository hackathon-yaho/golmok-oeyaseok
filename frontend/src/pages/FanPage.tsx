import { Link } from 'react-router'
import { useDemo, useGames } from '../api/queries'
import type { Game } from '../api/types'
import { GameRow } from '../components/GameRow'
import { Notice, Pending } from '../components/Notice'
import { ReplayBoard } from '../components/ReplayBoard'
import { PageTitle, Panel, SectionTitle, Tag } from '../components/ui'
import { buttonClass } from '../lib/button'
import { formatNumber } from '../lib/format'

/** S-03 경기 목록 */
export function FanPage() {
  const games = useGames()
  if (!games.data) return <Pending {...games} />

  const replay = games.data.find((game) => game.is_replay)
  const others = games.data.filter((game) => !game.is_replay)

  return (
    <>
      <PageTitle>어느 경기를 볼까요?</PageTitle>
      {games.data.length === 0 && <Notice>앞으로 2주 안에 경기가 없습니다.</Notice>}
      <div className="grid grid-cols-1 gap-7">
        {replay && <OpenGame game={replay} />}
        {others.length > 0 && (
          <section>
            <SectionTitle>다른 경기</SectionTitle>
            <Panel className="mt-3">
              <ul>
                {others.map((game) => (
                  <GameRow key={game.id} game={game}>
                    <ForecastTag forecast={game.forecast} />
                  </GameRow>
                ))}
              </ul>
            </Panel>
          </section>
        )}
      </div>
    </>
  )
}

function OpenGame({ game }: { game: Game }) {
  const { data: demo } = useDemo()
  // 경기 중에는 예약이 끝나므로 바로 앉을 자리로 보낸다.
  const isPlaying = demo?.scene === 'eighth_inning'

  return (
    <ReplayBoard game={game} forecast={game.forecast} caption="표를 못 구할 것으로 보입니다">
      <Link
        to={isPlaying ? '/fan/walk-in' : `/fan/games/${game.id}`}
        className={buttonClass('accent', 'w-full md:min-h-14 md:text-lg')}
      >
        {isPlaying ? '바로 앉을 자리 받기' : '골목 자리 예약하기'}
      </Link>
    </ReplayBoard>
  )
}

function ForecastTag({ forecast }: Pick<Game, 'forecast'>) {
  if (!forecast) return <span className="text-sm text-muted">예보 전</span>
  return forecast.is_overflow ? (
    <Tag tone="alert">{formatNumber(forecast.overflow)}명 넘침</Tag>
  ) : (
    <Tag>좌석 여유</Tag>
  )
}
