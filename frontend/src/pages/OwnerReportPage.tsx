import { useParams } from 'react-router'
import { useDemo, useOwnerForecasts, useShopBoard, useShopReports } from '../api/queries'
import { Audience } from '../components/Audience'
import { RankColumns, ShareBar, Units } from '../components/Charts'
import { GameTitle } from '../components/GameTitle'
import { MailBox } from '../components/MailBox'
import { Pending } from '../components/Notice'
import { Panel, Stats } from '../components/Panel'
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
  const shops = registeredShops(board.data.shops)
  const rates = shops.map((item) => fillOf([item]).rate)
  const place = 1 + rates.filter((rate) => rate > fill.rate).length

  return (
    <>
      <GameTitle
        title={numbers ? `손님 ${formatNumber(numbers.seated)}명이 다녀갔어요` : `지금까지 ${teams}팀이 예약했어요`}
        game={game}
      />
      <Stats
        items={
          numbers
            ? [
                {
                  label: '자리가 찬 비율',
                  value: `${numbers.occupancy ?? 0}%`,
                  rate: numbers.occupancy ?? 0,
                  note: `${formatNumber(numbers.offered)}자리 가운데`,
                },
                { label: '음식값', value: formatWon(numbers.payment_amount), note: `결제 ${numbers.payment_count}건` },
                { label: '예약', value: `${formatNumber(numbers.reserved)}명`, note: `${teams}팀` },
                { label: '예매 순위', value: `${place}위`, note: `골목 ${rates.length}곳 가운데` },
              ]
            : [
                {
                  label: '예매율',
                  value: `${fill.rate}%`,
                  rate: fill.rate,
                  note: `${fill.offered}자리 가운데 ${fill.reserved}자리`,
                },
                {
                  label: '남은 좌석',
                  value: openCount(shop) > 0 ? `${openCount(shop)}개` : fill.offered > 0 ? '매진' : '없음',
                  note: `예약 ${teams}팀`,
                },
                {
                  label: '알맞은 자리',
                  value: wanted === undefined ? '아직' : `${formatNumber(wanted)}자리`,
                  note: '예상 관중에 맞춘 수',
                },
                {
                  label: '예매 순위',
                  value: fill.offered > 0 ? `${place}위` : '아직',
                  note: `골목 ${rates.length}곳 가운데`,
                },
              ]
        }
      />

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[1.5fr_1fr]">
        <Panel title="골목에서 우리 가게">
          {fill.offered > 0 ? (
            <RankColumns values={rates} mine={fill.rate} average={fillOf(shops).rate} />
          ) : (
            <p className="py-12 text-center text-muted">자리를 내놓으면 순위가 나와요</p>
          )}
        </Panel>
        <div className="grid gap-3">
          {numbers && (
            <Panel title="예약한 손님은 다 왔나">
              <ShareBar
                parts={[
                  {
                    key: 'seated',
                    label: '온 손님',
                    value: numbers.seated,
                    text: `${formatNumber(numbers.seated)}명`,
                    look: 'bg-tone',
                  },
                  {
                    key: 'missed',
                    label: '안 온 손님',
                    value: numbers.reserved - numbers.seated,
                    text: `${formatNumber(numbers.reserved - numbers.seated)}명`,
                    look: 'bg-[#ccd1d8]',
                  },
                ]}
                hasNames
              />
            </Panel>
          )}
          <Panel title="좌석 종류별 예매">
            <Units
              rows={seats.map(({ size, count, reserved }) => ({
                key: `${size}`,
                label: `${size}인석`,
                filled: reserved,
                count,
              }))}
            />
          </Panel>
        </div>
      </div>

      <Audience
        className="mt-3"
        wantedOf={(id) => forecasts?.find((item) => item.id === id)?.forecast.shop_recommended_seats}
      />
      <section className="panel mt-3 p-5 lg:p-6">
        <MailBox shopId={shopId} description="새 예보와 경기 다음 날 리포트를 보내 드려요." />
      </section>
    </>
  )
}
