import { useParams } from 'react-router'
import { useDemo, useOwnerForecasts, useShopBoard, useShopReports } from '../api/queries'
import { Audience } from '../components/Audience'
import { Funnel, RankColumns, StackBars } from '../components/Charts'
import { MailBox } from '../components/MailBox'
import { Pending } from '../components/Notice'
import { Panel } from '../components/Panel'
import { StatHero } from '../components/StatHero'
import { formatNumber, formatWon } from '../lib/format'
import { fillOf, openCount, registeredShops, seatsOf } from '../lib/seats'

/**
 * S-11 내 가게 리포트. 경기 다음 날에는 다녀간 손님과 음식값을, 그 전에는 지금까지의 예매를 통계로 보인다.
 * 다른 가게와는 팬에게도 보이는 예매율만 견주고, 손님과 음식값은 내 가게의 것만 쓴다(R-RPT-03).
 */
export function OwnerReportPage() {
  const { shopId = '' } = useParams()
  const { data: demo } = useDemo()
  const board = useShopBoard(demo?.replay_game.id ?? '')
  const { data: reports } = useShopReports(shopId)
  const { data: forecasts } = useOwnerForecasts(shopId)
  const shop = board.data?.shops.find(({ id }) => id === shopId)
  if (!demo || !board.data || !shop) return <Pending {...board} />

  const { game } = board.data
  const fill = fillOf([shop])
  const seats = seatsOf([shop])
  const teams = seats.reduce((sum, { reserved }) => sum + reserved, 0)
  const numbers = reports?.find((report) => report.game.id === game.id)?.numbers
  const wanted = forecasts?.find(({ id }) => id === game.id)?.forecast.shop_recommended_seats
  const rates = registeredShops(board.data.shops).map((item) => fillOf([item]).rate)
  const place = 1 + rates.filter((rate) => rate > fill.rate).length

  return (
    <>
      {numbers ? (
        <StatHero
          game={game}
          rate={{ label: '자리가 찬 비율', value: numbers.occupancy ?? 0 }}
          title={`손님 ${formatNumber(numbers.seated)}명이 다녀갔어요`}
          stats={[
            { label: '음식값', value: formatWon(numbers.payment_amount) },
            { label: '결제', value: `${formatNumber(numbers.payment_count)}건` },
            { label: '예약', value: `${formatNumber(numbers.reserved)}명` },
            { label: '오지 않은 손님', value: `${formatNumber(numbers.reserved - numbers.seated)}명` },
          ]}
        />
      ) : (
        <StatHero
          game={game}
          rate={{ label: '예매율', value: fill.rate }}
          title={`지금까지 ${formatNumber(teams)}팀이 예약했어요`}
          stats={[
            { label: '내놓은 자리', value: `${formatNumber(fill.offered)}자리` },
            { label: '예약된 자리', value: `${formatNumber(fill.reserved)}자리` },
            { label: '남은 좌석', value: `${openCount(shop)}개` },
            { label: '알맞은 자리', value: wanted === undefined ? '아직' : `${formatNumber(wanted)}자리` },
          ]}
        />
      )}

      <div className="mt-3 grid grid-cols-1 gap-3 lg:mt-4 lg:grid-cols-3 lg:gap-4">
        <Panel title="손님 흐름">
          {numbers ? (
            <Funnel
              steps={[
                { label: '내놓은 자리', value: numbers.offered, text: formatNumber(numbers.offered) },
                { label: '예약', value: numbers.reserved, text: `${formatNumber(numbers.reserved)}명` },
                { label: '입장', value: numbers.seated, text: `${formatNumber(numbers.seated)}명` },
              ]}
            />
          ) : (
            <Funnel
              steps={[
                { label: '내놓은 자리', value: fill.offered, text: formatNumber(fill.offered) },
                { label: '예약된 자리', value: fill.reserved, text: formatNumber(fill.reserved) },
                { label: '입장', value: shop.seated, text: `${formatNumber(shop.seated)}명` },
              ]}
            />
          )}
        </Panel>
        <Panel title="좌석 종류별 예매">
          <StackBars
            names={['예약', '남음']}
            rows={seats.map(({ size, count, reserved }) => ({
              key: `${size}`,
              label: `${size}인석`,
              filled: reserved,
              rest: count - reserved,
              unit: '개',
            }))}
          />
          <p className="mt-5 rounded-xl bg-ground px-4 py-3 text-[0.9375rem] text-soft">
            {busiest(seats)}
          </p>
        </Panel>
        <Panel title="골목에서 우리 가게" aside={`${rates.length}곳 가운데`}>
          {fill.offered > 0 ? (
            <>
              <p className="text-3xl font-bold tracking-tight">
                예매율 {place}위
              </p>
              <RankColumns values={rates} mine={fill.rate} />
            </>
          ) : (
            <p className="py-8 text-center text-muted">자리를 내놓으면 순위가 나와요</p>
          )}
        </Panel>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:mt-4 lg:grid-cols-3 lg:gap-4">
        <Audience
          className="lg:col-span-2"
          wantedOf={(id) => forecasts?.find((item) => item.id === id)?.forecast.shop_recommended_seats}
        />
        <section className="card p-5 lg:p-6">
          <MailBox shopId={shopId} description="새 예보와 경기 다음 날 리포트를 보내 드려요." />
        </section>
      </div>
    </>
  )
}

/** 어떤 좌석이 인기인지 한 줄로. 다음에 무엇을 더 내놓을지 볼 때 쓴다. */
function busiest(seats: { size: number; count: number; reserved: number }[]): string {
  const full = seats.filter(({ count, reserved }) => count > 0 && reserved === count).map(({ size }) => `${size}인석`)
  if (full.length > 0) return `${full.join(', ')}은 모두 예약됐어요`
  const open = seats.filter(({ count, reserved }) => count > reserved)
  return open.length > 0 ? '아직 종류마다 빈자리가 있어요' : '아직 내놓은 자리가 없어요'
}
