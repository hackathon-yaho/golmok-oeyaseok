import { Link, useParams } from 'react-router'
import { useOwnerForecasts } from '../api/queries'
import type { OwnerForecast } from '../api/types'
import { GameRow } from '../components/GameRow'
import { MailBox } from '../components/MailBox'
import { Notice, Pending } from '../components/Notice'
import { ReplayBoard } from '../components/ReplayBoard'
import { Band, PageTitle, SectionTitle, Stat, Tag } from '../components/ui'
import { buttonClass } from '../lib/button'
import { formatNumber } from '../lib/format'

/** S-08 예보 */
export function OwnerForecastPage() {
  const { shopId = '' } = useParams()
  const forecasts = useOwnerForecasts(shopId)
  if (!forecasts.data) return <Pending {...forecasts} />

  const replay = forecasts.data.find((game) => game.is_replay)
  const others = forecasts.data.filter((game) => !game.is_replay)

  return (
    <>
      <PageTitle>
        {replay?.forecast.is_overflow
          ? `${formatNumber(replay.forecast.overflow)}명쯤 표를 못 구해요`
          : '앞으로 2주 예보'}
      </PageTitle>
      {forecasts.data.length === 0 && <Notice>아직 나온 예보가 없어요.</Notice>}
      {replay && (
        <>
          <OpenForecast game={replay} shopId={shopId} />
          <Band />
        </>
      )}
      {others.length > 0 && (
        <>
          <SectionTitle>다른 경기</SectionTitle>
          <ul className="mt-1">
            {others.map((game) => (
              <GameRow key={game.id} game={game}>
                <ForecastSummary forecast={game.forecast} />
              </GameRow>
            ))}
          </ul>
          <Band />
        </>
      )}
      <MailBox shopId={shopId} description="새 예보와 경기 다음 날 리포트를 보내 드려요." />
    </>
  )
}

function OpenForecast({ game, shopId }: { game: OwnerForecast; shopId: string }) {
  const { forecast } = game
  return (
    <ReplayBoard game={game} forecast={forecast}>
      {forecast.sentence && <p className="mb-4 text-soft">{forecast.sentence}</p>}
      <dl>
        <Stat label="우리 가게에 알맞은 자리">
          <strong>{formatNumber(forecast.shop_recommended_seats)}자리</strong>
        </Stat>
        <Stat label="골목 전체에 필요한 자리">{formatNumber(forecast.recommended_seats)}자리</Stat>
        <Stat label="예상 관중">{formatNumber(forecast.attendance)}명</Stat>
      </dl>
      <Link to={`/owner/${shopId}/seats`} className={buttonClass('primary', 'mt-5 w-full')}>
        자리 내놓기
      </Link>
    </ReplayBoard>
  )
}

function ForecastSummary({ forecast }: Pick<OwnerForecast, 'forecast'>) {
  return forecast.is_overflow ? (
    <p className="shrink-0 text-right">
      <Tag isStrong>{formatNumber(forecast.overflow)}명 넘쳐요</Tag>
      <span className="block text-sm text-muted">
        우리 가게 {formatNumber(forecast.shop_recommended_seats)}자리
      </span>
    </p>
  ) : (
    <Tag>표 여유</Tag>
  )
}
