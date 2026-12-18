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
      <PageTitle>경기 목록</PageTitle>
      {games.data.length === 0 && <Notice>앞으로 2주 안에 경기가 없습니다.</Notice>}
      <div className={replay ? 'grid grid-cols-1 items-start gap-8 lg:grid-cols-[3fr_2fr] lg:gap-10' : ''}>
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
  // 경기 중에는 예약이 끝났으므로 바로 앉을 자리를 앞세운다.
  const isPlaying = demo?.scene === 'eighth_inning'

  return (
    <ReplayBoard game={game} forecast={game.forecast} caption="표를 못 구할 것으로 보입니다">
      <div className="grid gap-2 sm:grid-cols-2">
        <Link
          to={`/fan/games/${game.id}`}
          className={buttonClass(isPlaying ? 'onFence' : 'accent', isPlaying ? 'order-2' : '')}
        >
          골목 자리 예약하기
        </Link>
        <Link to="/fan/walk-in" className={buttonClass(isPlaying ? 'accent' : 'onFence')}>
          바로 앉을 자리
        </Link>
      </div>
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
