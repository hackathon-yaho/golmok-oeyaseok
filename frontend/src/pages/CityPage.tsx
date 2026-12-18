import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useDemo, useGames, useReport, useReportGames, useShopBoard } from '../api/queries'
import type { GameRef, ReportNumbers, ReservableShop, Side } from '../api/types'
import { Audience } from '../components/Audience'
import { BarList, Funnel, StackBars } from '../components/Charts'
import { FlowTrend } from '../components/FlowTrend'
import { LiveCard } from '../components/LiveNow'
import { TeamLogo } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { Panel, Segmented } from '../components/Panel'
import { ShopMap } from '../components/ShopMap'
import { GroupTitle, StatHero } from '../components/StatHero'
import { buttonClass } from '../lib/button'
import { formatNumber, formatWon } from '../lib/format'
import { fillOf, isStarted, openCount, registeredShops, seatsOf } from '../lib/seats'

const ignore = () => undefined
const rateOf = (shop: ReservableShop) => fillOf([shop]).rate

type Order = 'rate' | 'open' | 'sales'

/** S-12 서울시의 첫 화면. 골목 전체를 먼저 보이고, 구역과 정렬을 바꿔 가며 가게를 들여다본다. */
export function CityPage() {
  const { data: demo } = useDemo()
  const board = useShopBoard(demo?.replay_game.id ?? '')
  const { data: games } = useGames()
  const { data: reportGames } = useReportGames()
  const { data: report } = useReport(reportGames?.at(0)?.id)
  const [side, setSide] = useState<Side | 'all'>('all')
  const [order, setOrder] = useState<Order>('rate')
  const [selectedId, setSelectedId] = useState<string>()
  if (!demo || !board.data) return <Pending {...board} />

  const { game } = board.data
  const all = registeredShops(board.data.shops)
  const whole = fillOf(all)
  const total = report?.total
  const wanted = games?.find(({ id }) => id === game.id)?.forecast?.recommended_seats

  // 아래의 그래프는 모두 고른 구역의 가게만 쓴다.
  const shops = all.filter((shop) => side === 'all' || shop.side === side)
  const numbersOf = new Map(report?.shops.map(({ shop, ...numbers }) => [shop.id, numbers]))
  const salesOf = (shop: ReservableShop) => numbersOf.get(shop.id)?.payment_amount ?? 0
  const shown = order === 'sales' && !report ? 'rate' : order
  const sizes = { rate: rateOf, open: (shop: ReservableShop) => openCount(shop), sales: salesOf }
  const ranked = shops.toSorted((a, b) => sizes[shown](b) - sizes[shown](a))
  const selected = shops.find(({ id }) => id === selectedId)

  return (
    <>
      {total ? (
        <StatHero
          game={game}
          rate={{ label: '자리가 찬 비율', value: total.occupancy ?? 0 }}
          title={`골목 ${all.length}곳에 ${formatNumber(total.seated)}명이 다녀갔어요`}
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
          rate={{ label: '예매율', value: whole.rate }}
          title={`골목 ${all.length}곳에 ${formatNumber(teamsOf(all))}팀이 예약했어요`}
          stats={[
            { label: '내놓은 자리', value: `${formatNumber(whole.offered)}자리` },
            { label: '예약된 자리', value: `${formatNumber(whole.reserved)}자리` },
            { label: '매진인 가게', value: `${all.filter((shop) => openCount(shop) === 0).length}곳` },
            isStarted(game, demo.now)
              ? { label: '앉은 손님', value: `${formatNumber(seatedOf(all))}명` }
              : { label: '알맞은 자리', value: wanted === undefined ? '아직' : `${formatNumber(wanted)}자리` },
          ]}
        />
      )}

      {/* 구역은 이 안의 지도, 순위, 흐름에만 걸린다. 다 지나가면 띠도 함께 올라간다. */}
      <section aria-label="가게별 예매">
        <div className="sticky top-14 z-[5] -mx-4 mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-ground px-4 py-2.5 lg:-mx-8 lg:px-8">
          <Segmented
            legend="구역"
            name="city-side"
            options={[
              { value: 'all', label: '골목 전체' },
              ...(['home', 'away'] as const).map((value) => ({
                value,
                label: (
                  <>
                    <TeamLogo team={game[value]} className="size-6" />
                    {game[value]}
                  </>
                ),
              })),
            ]}
            value={side}
            onChange={(value) => {
              setSide(value)
              setSelectedId(undefined)
            }}
          />
          <Link to="/city/shops" className={buttonClass('small')}>
            표로 보기
          </Link>
        </div>

        <div className="mt-1 grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
          <section className="card relative overflow-hidden">
            <ShopMap
              isFollowing
              shops={shops}
              rateOf={rateOf}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onView={ignore}
              className="relative h-full"
              height="h-96 lg:h-full lg:min-h-[34rem]"
            />
            {selected ? (
              <ShopCard shop={selected} game={game} numbers={numbersOf.get(selected.id)} />
            ) : (
              <p className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-ink/80 px-3.5 py-1.5 text-sm font-medium text-white">
                가게를 누르면 자세히 보여요
              </p>
            )}
          </section>
          <Panel
            title={`가게 ${shops.length}곳`}
            aside={
              <Segmented
                legend="정렬"
                name="city-order"
                options={[
                  { value: 'rate', label: '예매율' },
                  { value: 'open', label: '남은 좌석' },
                  ...(report ? [{ value: 'sales' as const, label: '음식값' }] : []),
                ]}
                value={shown}
                onChange={setOrder}
              />
            }
          >
            <BarList
              max={shown === 'rate' ? 100 : undefined}
              selected={selectedId}
              onSelect={(id) => setSelectedId(id === selectedId ? undefined : id)}
              bars={ranked.map((shop, i) => ({
                key: shop.id,
                label: (
                  <>
                    <span className="mr-2 inline-block w-5 text-right font-semibold text-muted">{i + 1}</span>
                    {shop.name}
                  </>
                ),
                value: sizes[shown](shop),
                text: textOf(shown, sizes[shown](shop)),
              }))}
            />
          </Panel>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 lg:mt-4 lg:grid-cols-3 lg:gap-4">
          <Panel title="손님 흐름">
            <Funnel steps={flowOf(shops, report && shops.map((shop) => numbersOf.get(shop.id)!))} />
          </Panel>
          <Panel title="좌석 종류별" className="lg:col-span-2">
            <StackBars
              names={['예약', '남음']}
              rows={seatsOf(shops).map(({ size, count, reserved }) => ({
                key: `${size}`,
                label: `${size}인석`,
                filled: reserved,
                rest: count - reserved,
                unit: '개',
              }))}
            />
          </Panel>
        </div>
      </section>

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

const teamsOf = (shops: ReservableShop[]) => seatsOf(shops).reduce((sum, { reserved }) => sum + reserved, 0)
const seatedOf = (shops: ReservableShop[]) => shops.reduce((sum, { seated }) => sum + seated, 0)

function textOf(order: Order, value: number): string {
  if (order === 'sales') return formatWon(value)
  if (order === 'open') return value > 0 ? `${value}개` : '매진'
  return value === 100 ? '매진' : `${value}%`
}

/** 내놓은 자리에서 예약, 입장까지. 리포트가 나오면 그 인원으로 센다. */
function flowOf(shops: ReservableShop[], numbers?: ReportNumbers[]) {
  const { offered, reserved } = fillOf(shops)
  const people = (key: 'reserved' | 'seated') => (numbers ?? []).reduce((sum, item) => sum + item[key], 0)
  const seated = numbers ? people('seated') : seatedOf(shops)
  return [
    { label: '내놓은 자리', value: offered, text: formatNumber(offered) },
    numbers
      ? { label: '예약', value: people('reserved'), text: `${formatNumber(people('reserved'))}명` }
      : { label: '예약된 자리', value: reserved, text: formatNumber(reserved) },
    { label: '입장', value: seated, text: `${formatNumber(seated)}명` },
  ]
}

interface ShopCardProps {
  shop: ReservableShop
  game: GameRef
  /** 리포트가 나온 뒤의 숫자 */
  numbers?: ReportNumbers
}

/** 지도에서 고른 가게. 지도 아래쪽에 얹는다. */
function ShopCard({ shop, game, numbers }: ShopCardProps) {
  const { offered, reserved, rate } = fillOf([shop])
  return (
    <div
      role="status"
      className="absolute inset-x-3 bottom-3 animate-rise rounded-2xl bg-white p-4 shadow-[0_4px_20px_rgb(0_0_0/0.18)]"
    >
      <div className="flex items-center gap-3">
        <TeamLogo team={game[shop.side]} className="size-10" />
        <p className="min-w-0 flex-1 leading-snug">
          <span className="block truncate text-lg font-bold">{shop.name}</span>
          <span className="block truncate text-sm text-muted">
            {shop.category}, {shop.address}
          </span>
        </p>
        <p className="shrink-0 text-right">
          <span className="block text-2xl leading-none font-bold text-accent">{rate}%</span>
          <span className="text-sm text-muted">예매율</span>
        </p>
      </div>
      <p className="mt-3 flex flex-wrap gap-1.5 text-sm">
        <Chip>
          예약 {formatNumber(reserved)} / {formatNumber(offered)}자리
        </Chip>
        {seatsOf([shop])
          .filter(({ count }) => count > 0)
          .map(({ size, count, reserved: taken }) => (
            <Chip key={size}>
              {size}인석 {taken === count ? '매진' : `${count - taken}개 남음`}
            </Chip>
          ))}
        {numbers && <Chip>다녀간 손님 {formatNumber(numbers.seated)}명</Chip>}
        {numbers && <Chip>음식값 {formatWon(numbers.payment_amount)}</Chip>}
      </p>
    </div>
  )
}

function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-chalk px-3 py-1 font-medium">{children}</span>
}
