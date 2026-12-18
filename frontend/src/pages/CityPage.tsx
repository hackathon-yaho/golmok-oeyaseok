import { Link } from 'react-router'
import { useDemo, useGames, useReport, useReportGames, useShopBoard } from '../api/queries'
import { Audience } from '../components/Audience'
import { BarList, Funnel } from '../components/Charts'
import { FlowTrend } from '../components/FlowTrend'
import { LiveCard } from '../components/LiveNow'
import { TeamLogo } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { Panel } from '../components/Panel'
import { ShopMap } from '../components/ShopMap'
import { GroupTitle, StatHero } from '../components/StatHero'
import { buttonClass } from '../lib/button'
import { formatNumber, formatWon } from '../lib/format'
import { fillOf, isStarted, openCount, registeredShops, seatsOf } from '../lib/seats'

const ignore = () => undefined
const rateOf = (shop: Parameters<typeof openCount>[0]) => fillOf([shop]).rate

/** S-12 서울시의 첫 화면. 골목 전체가 얼마나 예매됐는지 먼저 보이고, 가게와 구역, 골목의 흐름 순서로 내려간다. */
export function CityPage() {
  const { data: demo } = useDemo()
  const board = useShopBoard(demo?.replay_game.id ?? '')
  const { data: games } = useGames()
  const { data: reportGames } = useReportGames()
  const { data: report } = useReport(reportGames?.at(0)?.id)
  if (!demo || !board.data) return <Pending {...board} />

  const { game } = board.data
  const shops = registeredShops(board.data.shops)
  const fill = fillOf(shops)
  const seats = seatsOf(shops)
  const teams = seats.reduce((sum, { reserved }) => sum + reserved, 0)
  const seated = shops.reduce((sum, shop) => sum + shop.seated, 0)
  const soldOut = shops.filter((shop) => openCount(shop) === 0).length
  const wanted = games?.find(({ id }) => id === game.id)?.forecast?.recommended_seats
  const total = report?.total
  const ranked = shops.toSorted((a, b) => rateOf(b) - rateOf(a))

  return (
    <>
      {total ? (
        <StatHero
          game={game}
          rate={{ label: '자리가 찬 비율', value: total.occupancy ?? 0 }}
          title={`골목 ${shops.length}곳에 ${formatNumber(total.seated)}명이 다녀갔어요`}
          stats={[
            { label: '음식값', value: `${formatNumber(Math.round(total.payment_amount / 10_000))}만원` },
            { label: '결제', value: `${formatNumber(total.payment_count)}건` },
            { label: '예약', value: `${formatNumber(total.reserved)}명` },
            { label: '오지 않은 손님', value: `${formatNumber(total.reserved - total.seated)}명` },
          ]}
        />
      ) : (
        <StatHero
          game={game}
          rate={{ label: '예매율', value: fill.rate }}
          title={`골목 ${shops.length}곳에 ${formatNumber(teams)}팀이 예약했어요`}
          stats={[
            { label: '내놓은 자리', value: `${formatNumber(fill.offered)}자리` },
            { label: '예약된 자리', value: `${formatNumber(fill.reserved)}자리` },
            { label: '매진인 가게', value: `${soldOut}곳` },
            isStarted(game, demo.now)
              ? { label: '앉은 손님', value: `${formatNumber(seated)}명` }
              : { label: '알맞은 자리', value: wanted === undefined ? '아직' : `${formatNumber(wanted)}자리` },
          ]}
        />
      )}

      <GroupTitle
        aside={
          <Link to="/city/shops" className={buttonClass('small')}>
            표로 보기
          </Link>
        }
      >
        가게별 예매
      </GroupTitle>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
        <section className="card overflow-hidden">
          <ShopMap shops={shops} rateOf={rateOf} onSelect={ignore} onView={ignore} className="relative h-full" height="h-80 lg:h-full" />
        </section>
        <section className="card p-5 lg:p-6">
          <BarList
            max={100}
            bars={ranked.map((shop, i) => ({
              key: shop.id,
              label: (
                <>
                  <span className="mr-2 inline-block w-5 text-right font-semibold text-muted">{i + 1}</span>
                  {shop.name}
                </>
              ),
              value: rateOf(shop),
              text: rateOf(shop) === 100 ? '매진' : `${rateOf(shop)}%`,
            }))}
          />
        </section>
      </div>

      <GroupTitle>자리와 손님</GroupTitle>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-4">
        <Panel title="손님 흐름">
          <Funnel
            steps={[
              { label: '내놓은 자리', value: fill.offered, text: formatNumber(fill.offered) },
              total
                ? { label: '예약', value: total.reserved, text: `${formatNumber(total.reserved)}명` }
                : { label: '예약된 자리', value: fill.reserved, text: formatNumber(fill.reserved) },
              { label: '입장', value: total?.seated ?? seated, text: `${formatNumber(total?.seated ?? seated)}명` },
            ]}
          />
        </Panel>
        <Panel title="좌석 종류별" aside="예약 / 전체">
          <BarList
            max={100}
            bars={seats.map(({ size, count, reserved }) => ({
              key: `${size}`,
              label: `${size}인석`,
              value: count > 0 ? (reserved / count) * 100 : 0,
              text: `${reserved} / ${count}개`,
            }))}
          />
        </Panel>
        <Panel title="응원 구역별" aside="예약 / 전체">
          <BarList
            max={100}
            bars={(['home', 'away'] as const).map((side) => {
              const part = fillOf(shops.filter((shop) => shop.side === side))
              return {
                key: side,
                label: (
                  <span className="flex items-center gap-2 font-semibold">
                    <TeamLogo team={game[side]} className="size-8" />
                    {game[side]}
                  </span>
                ),
                value: part.rate,
                text: `${formatNumber(part.reserved)} / ${formatNumber(part.offered)}`,
              }
            })}
          />
        </Panel>
        {report && (
          <Panel title="가게별 음식값" className="lg:col-span-3">
            <BarList
              bars={report.shops
                .filter(({ payment_amount }) => payment_amount > 0)
                .toSorted((a, b) => b.payment_amount - a.payment_amount)
                .slice(0, 8)
                .map(({ shop, payment_amount }) => ({
                  key: shop.id,
                  label: shop.name,
                  value: payment_amount,
                  text: formatWon(payment_amount),
                }))}
            />
          </Panel>
        )}
      </div>

      <GroupTitle
        aside={
          <Link to="/city/flow" className={buttonClass('small')}>
            달마다 보기
          </Link>
        }
      >
        골목의 흐름
      </GroupTitle>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
        <FlowTrend />
        <Audience />
      </div>
      <LiveCard />
    </>
  )
}
