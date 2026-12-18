import { Link } from 'react-router'
import { useDemo, useGames, useReport, useReportGames, useShopBoard } from '../api/queries'
import { Audience } from '../components/Audience'
import { BarList } from '../components/Charts'
import { FlowTrend } from '../components/FlowTrend'
import { GameTitle } from '../components/GameTitle'
import { TeamLogo } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { Panel, Tile, Tiles } from '../components/Panel'
import { buttonClass } from '../lib/button'
import { formatNumber, formatWon } from '../lib/format'
import { fillOf, isStarted, openCount, registeredShops, seatsOf } from '../lib/seats'

/** S-12 서울시의 첫 화면. 골목 전체가 얼마나 예매됐는지와 앞뒤의 흐름을 그래프로 모은다. */
export function CityPage() {
  const { data: demo } = useDemo()
  const board = useShopBoard(demo?.replay_game.id ?? '')
  const { data: games } = useGames()
  const { data: reportGames } = useReportGames()
  const { data: report } = useReport(reportGames?.at(0)?.id)
  if (!demo || !board.data) return <Pending {...board} />

  const { game } = board.data
  const shops = registeredShops(board.data.shops)
  const { offered, reserved, rate } = fillOf(shops)
  const seats = seatsOf(shops)
  const wanted = games?.find(({ id }) => id === game.id)?.forecast?.recommended_seats
  const total = report?.total

  return (
    <>
      <GameTitle title="골목 예매 현황" game={game} />
      <Tiles>
        <Tile
          isMain
          label="예매율"
          value={`${rate}%`}
          note={`${formatNumber(offered)}자리 가운데 ${formatNumber(reserved)}자리`}
        />
        <Tile
          label="함께하는 가게"
          value={`${shops.length}곳`}
          note={`매진 ${shops.filter((shop) => openCount(shop) === 0).length}곳`}
        />
        <Tile
          label="예약"
          value={`${formatNumber(seats.reduce((sum, seat) => sum + seat.reserved, 0))}팀`}
          note={`좌석 ${formatNumber(seats.reduce((sum, seat) => sum + seat.count, 0))}개 가운데`}
        />
        {isStarted(game, demo.now) ? (
          <Tile
            label={total ? '다녀간 손님' : '앉은 손님'}
            value={`${formatNumber(shops.reduce((sum, { seated }) => sum + seated, 0))}명`}
            note="입장을 확인한 손님"
          />
        ) : (
          <Tile
            label="골목에 알맞은 자리"
            value={wanted === undefined ? '아직' : `${formatNumber(wanted)}자리`}
            note="예상 관중에 맞춘 수"
          />
        )}
      </Tiles>
      {total && (
        <div className="mt-3 lg:mt-4">
          <Tiles>
            <Tile label="착석률" value={total.occupancy === null ? '없음' : `${total.occupancy}%`} note="내놓은 자리에 앉은 비율" />
            <Tile label="결제" value={`${formatNumber(total.payment_count)}건`} note={`예약 손님 ${formatNumber(total.reserved)}명`} />
            <Tile label="음식값" value={`${formatNumber(Math.round(total.payment_amount / 10_000))}만원`} note="경기 하나에" />
            <Tile label="오지 않은 손님" value={`${formatNumber(total.reserved - total.seated)}명`} note="예약하고 입장하지 않음" />
          </Tiles>
        </div>
      )}

      <div className="mt-3 grid grid-cols-1 gap-3 lg:mt-4 lg:grid-cols-2 lg:gap-4">
        <Panel
          title="가게별 예매율"
          aside={
            <Link to="/city/shops" className={buttonClass('small', 'text-ink')}>
              표로 보기
            </Link>
          }
        >
          <BarList
            max={100}
            bars={shops
              .map((shop) => ({ shop, rate: fillOf([shop]).rate }))
              .toSorted((a, b) => b.rate - a.rate)
              .map(({ shop, rate: value }) => ({
                key: shop.id,
                label: shop.name,
                value,
                text: value === 100 ? '매진' : `${value}%`,
              }))}
          />
        </Panel>
        <div className="grid min-w-0 content-start gap-3 lg:gap-4">
          <Panel title="좌석 종류별 예매" aside="예약 / 전체">
            <BarList
              max={100}
              bars={seats.map(({ size, count, reserved: taken }) => ({
                key: `${size}`,
                label: `${size}인석`,
                value: count > 0 ? (taken / count) * 100 : 0,
                text: `${taken} / ${count}개`,
              }))}
            />
          </Panel>
          <Panel title="응원 구역별 예매" aside="예약 / 전체">
            <BarList
              max={100}
              bars={(['home', 'away'] as const).map((side) => {
                const fill = fillOf(shops.filter((shop) => shop.side === side))
                return {
                  key: side,
                  label: (
                    <span className="flex items-center gap-2 font-semibold">
                      <TeamLogo team={game[side]} className="size-8" />
                      {game[side]}
                    </span>
                  ),
                  value: fill.rate,
                  text: `${formatNumber(fill.reserved)} / ${formatNumber(fill.offered)}자리`,
                }
              })}
            />
          </Panel>
          <FlowTrend
            aside={
              <Link to="/city/flow" className={buttonClass('small', 'text-ink')}>
                달마다 보기
              </Link>
            }
          />
        </div>
        {report && (
          <Panel title="가게별 음식값" className="lg:col-span-2">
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
        <Audience className="lg:col-span-2" />
      </div>
    </>
  )
}
