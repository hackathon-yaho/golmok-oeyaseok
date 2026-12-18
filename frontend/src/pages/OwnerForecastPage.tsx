import { Link, useParams } from 'react-router'
import { useOwnerForecasts } from '../api/queries'
import type { OwnerForecast } from '../api/types'
import { GameRow } from '../components/GameRow'
import { MailBox } from '../components/MailBox'
import { Notice, Pending } from '../components/Notice'
import { ReplayBoard } from '../components/ReplayBoard'
import { PageTitle, Panel, SectionTitle, Tag } from '../components/ui'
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
      <PageTitle>넘침 예보</PageTitle>
      {forecasts.data.length === 0 && <Notice>아직 나온 예보가 없습니다.</Notice>}
      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[3fr_2fr]">
        {replay && <OpenForecast game={replay} shopId={shopId} />}
        <div className="grid grid-cols-1 gap-8">
          {others.length > 0 && (
            <section>
              <SectionTitle>다른 경기</SectionTitle>
              <Panel className="mt-3">
                <ul>
                  {others.map((game) => (
                    <GameRow key={game.id} game={game}>
                      <ForecastSummary forecast={game.forecast} />
                    </GameRow>
                  ))}
                </ul>
              </Panel>
            </section>
          )}
          <MailBox
            shopId={shopId}
            description="새 예보가 나올 때와 경기 다음 날 리포트가 나올 때 보냅니다."
          />
        </div>
      </div>
    </>
  )
}

function OpenForecast({ game, shopId }: { game: OwnerForecast; shopId: string }) {
  const { forecast } = game
  return (
    <ReplayBoard game={game} forecast={forecast} caption="표를 못 구할 것으로 보입니다">
      {forecast.sentence && <p className="mb-5 leading-relaxed">{forecast.sentence}</p>}
      <dl className="grid grid-cols-2 gap-4 border-t-3 border-line pt-3 md:border-t-4 md:pt-4">
        <div>
          <dt className="text-sm text-white/85">우리 가게 권장 좌석</dt>
          <dd className="font-sign text-3xl md:text-4xl">{formatNumber(forecast.shop_recommended_seats)}석</dd>
        </div>
        <div>
          <dt className="text-sm text-white/85">골목 전체 권장 좌석</dt>
          <dd className="font-sign text-3xl text-white/85 md:text-4xl">
            {formatNumber(forecast.recommended_seats)}석
          </dd>
        </div>
      </dl>
      <Link to={`/owner/${shopId}/seats`} className={buttonClass('accent', 'mt-4 w-full')}>
        자리 내놓기
      </Link>
    </ReplayBoard>
  )
}

function ForecastSummary({ forecast }: Pick<OwnerForecast, 'forecast'>) {
  return (
    <>
      {forecast.is_overflow ? (
        <Tag tone="alert">{formatNumber(forecast.overflow)}명 넘침</Tag>
      ) : (
        <Tag>좌석 여유</Tag>
      )}
      <p className="w-full text-sm text-muted">
        예상 관중 {formatNumber(forecast.attendance)}명
        {forecast.is_overflow &&
          `, 권장 좌석 골목 ${formatNumber(forecast.recommended_seats)}석, 우리 가게 ${formatNumber(forecast.shop_recommended_seats)}석`}
      </p>
    </>
  )
}
