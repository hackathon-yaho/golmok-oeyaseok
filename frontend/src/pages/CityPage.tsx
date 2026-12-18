import { useState } from 'react'
import { Link } from 'react-router'
import { useDemo, useGames, useReport, useReportGames, useShopBoard } from '../api/queries'
import type { GameRef, ReportNumbers, ReservableShop, Side } from '../api/types'
import { Audience } from '../components/Audience'
import { PairBars, ShareBar } from '../components/Charts'
import { FlowTrend } from '../components/FlowTrend'
import { GameTitle } from '../components/GameTitle'
import { DownIcon } from '../components/icons'
import { LiveLine } from '../components/LiveNow'
import { TeamLogo } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { Panel, Segmented, SideDot } from '../components/Panel'
import { OccupancyBar } from '../components/Report'
import { ShopMap } from '../components/ShopMap'
import { buttonClass } from '../lib/button'
import { formatNumber, formatWon } from '../lib/format'
import { fillOf, isStarted, openCount, registeredShops, seatsOf } from '../lib/seats'

type Zone = Side | 'all'

const ignore = () => undefined
const rateOf = (shop: ReservableShop) => fillOf([shop]).rate
const LOOKS = { home: 'bg-home', away: 'bg-away' } as const

/**
 * S-12 서울시의 첫 화면. 야구 기록지처럼 두 구역을 줄로 견준다.
 * 구역을 고르면 아래의 지도, 표, 그래프가 함께 걸러지고, 어느 쪽에서든 가게를 누르면 모두 그 가게를 가리킨다.
 */
export function CityPage() {
  const { data: demo } = useDemo()
  const board = useShopBoard(demo?.replay_game.id ?? '')
  const { data: games } = useGames()
  const { data: reportGames } = useReportGames()
  const { data: report } = useReport(reportGames?.at(0)?.id)
  const [zone, setZone] = useState<Zone>('all')
  const [selectedId, setSelectedId] = useState<string>()
  if (!demo || !board.data) return <Pending {...board} />

  const { game } = board.data
  const all = registeredShops(board.data.shops)
  const numbersOf = new Map(report?.shops.map(({ shop, ...numbers }) => [shop.id, numbers]))
  const shops = all.filter((shop) => zone === 'all' || shop.side === zone)
  const selected = shops.find(({ id }) => id === selectedId)
  const toggle = (id: string) => setSelectedId(id === selectedId ? undefined : id)

  function pickZone(next: Zone) {
    setZone(next)
    setSelectedId(undefined)
  }

  return (
    <>
      <GameTitle
        title={
          report
            ? `골목 ${all.length}곳에 ${formatNumber(report.total.seated)}명이 다녀갔어요`
            : `골목 ${all.length}곳에 ${formatNumber(teamsOf(all))}팀이 예약했어요`
        }
        game={game}
      />
      <Summary
        game={game}
        shops={all}
        total={report?.total}
        numbersOf={numbersOf}
        hasStarted={isStarted(game, demo.now)}
        wanted={games?.find(({ id }) => id === game.id)?.forecast?.recommended_seats}
        zone={zone}
        onZone={pickZone}
      />
      <LiveLine />

      <div className="mt-8 mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold tracking-[-0.01em]">가게마다</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            legend="구역"
            name="city-side"
            options={[
              { value: 'all', label: '골목 전체' },
              ...(['home', 'away'] as const).map((side) => ({
                value: side,
                label: (
                  <>
                    <SideDot side={side} />
                    {game[side]}
                  </>
                ),
              })),
            ]}
            value={zone}
            onChange={pickZone}
          />
          <Link to="/city/shops" className={buttonClass('small', 'min-h-10!')}>
            모두 표로
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_1.15fr]">
        <section className="panel relative overflow-hidden">
          <ShopMap
            isFollowing
            shops={shops}
            rateOf={rateOf}
            selectedId={selectedId}
            onSelect={toggle}
            onView={ignore}
            className="relative h-full"
            height="h-96 lg:h-full lg:min-h-[34rem]"
          />
          {selected && <ShopCard shop={selected} game={game} numbers={numbersOf.get(selected.id)} />}
        </section>
        <section className="panel min-w-0 p-5 lg:p-6">
          <ShopTable shops={shops} numbersOf={report ? numbersOf : undefined} selectedId={selectedId} onSelect={toggle} />
        </section>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_1.5fr]">
          <Panel title={report ? '어떤 좌석이 잘 나갔나' : '몇 명이 앉을 자리가 남았나'}>
            <PairBars
              unit="개"
              groups={seatsOf(shops).map(({ size }) => ({
                key: `${size}`,
                label: `${size}인석`,
                bars: (['home', 'away'] as const)
                  .filter((side) => zone === 'all' || zone === side)
                  .map((side) => {
                    const seat = seatsOf(shops.filter((shop) => shop.side === side)).find((item) => item.size === size)
                    return {
                      key: side,
                      name: game[side],
                      filled: seat?.reserved ?? 0,
                      count: seat?.count ?? 0,
                      look: LOOKS[side],
                    }
                  }),
              }))}
            />
          </Panel>
        <Audience />
      </div>

      <div className="mt-8 mb-3 flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold tracking-[-0.01em]">경기가 있는 날의 골목</h2>
        <Link to="/city/flow" className={buttonClass('small', 'min-h-10!')}>
          달마다 보기
        </Link>
      </div>
      <FlowTrend />
    </>
  )
}

const teamsOf = (shops: ReservableShop[]) => seatsOf(shops).reduce((sum, { reserved }) => sum + reserved, 0)

interface SummaryProps {
  game: GameRef
  shops: ReservableShop[]
  /** 리포트가 나온 뒤의 골목 전체. 음식값과 비율은 서버가 낸 것을 쓴다 */
  total?: ReportNumbers
  numbersOf: Map<string, ReportNumbers>
  hasStarted: boolean
  wanted?: number
  zone: Zone
  onZone: (zone: Zone) => void
}

/** 골목 전체의 비율 하나와, 두 구역을 줄로 견준 기록지. 줄을 누르면 아래가 그 구역으로 걸러진다. */
function Summary({ game, shops, total, numbersOf, hasStarted, wanted, zone, onZone }: SummaryProps) {
  const whole = fillOf(shops)
  const rate = total ? (total.occupancy ?? 0) : whole.rate

  /** 구역 하나의 인원. 리포트가 나오면 그 숫자로 센다 */
  function count(zone: Zone) {
    const here = shops.filter((shop) => zone === 'all' || shop.side === zone)
    const sum = (key: 'offered' | 'reserved' | 'seated') =>
      here.reduce((all, { id }) => all + (numbersOf.get(id)?.[key] ?? 0), 0)
    const fill = fillOf(here)
    const offered = total ? sum('offered') : fill.offered
    const reserved = total ? sum('reserved') : fill.reserved
    const seated = total ? sum('seated') : here.reduce((all, shop) => all + shop.seated, 0)
    return {
      shops: here.length,
      full: here.filter((shop) => openCount(shop) === 0).length,
      offered,
      reserved,
      seated,
      taken: total ? seated : reserved,
      rate: total ? (zone === 'all' ? rate : Math.round((seated / Math.max(offered, 1)) * 100)) : fill.rate,
    }
  }

  const heads = total
    ? ['가게', '내놓은 자리', '예약', '입장', '안 온 손님']
    : hasStarted
      ? ['가게', '내놓은 자리', '예약', '앉은 손님', '매진']
      : ['가게', '내놓은 자리', '예약', '남은 자리', '매진']
  const lines = (['home', 'away', 'all'] as const).map((key) => {
    const { shops, full, offered, reserved, seated, rate } = count(key)
    return {
      key,
      name: key === 'all' ? '골목 전체' : game[key],
      rate,
      cells: total
        ? [shops, offered, reserved, seated, reserved - seated]
        : [shops, offered, reserved, hasStarted ? seated : offered - reserved, full],
    }
  })
  const [home, away, both] = (['home', 'away', 'all'] as const).map(count)

  return (
    <section className="panel grid lg:grid-cols-[17rem_1fr]" aria-label="두 구역 견주기">
      <div className="flex items-end justify-between gap-4 border-rule p-5 max-lg:border-b lg:block lg:border-r lg:p-7">
        <div>
          <p className="text-soft">{total ? '자리가 찬 비율' : '예매율'}</p>
          <p className="text-[3.5rem] leading-none font-bold tracking-[-0.04em] lg:mt-1 lg:text-[5rem]">
            {rate}
            <span className="text-[0.5em]">%</span>
          </p>
        </div>
        <dl className="text-right text-[0.9375rem] lg:mt-6 lg:text-left">
          {total ? (
            <>
              <dt className="text-muted">음식값</dt>
              <dd className="text-xl font-bold">{formatWon(total.payment_amount)}</dd>
              <dd className="text-muted">결제 {formatNumber(total.payment_count)}건</dd>
            </>
          ) : (
            <>
              <dt className="text-muted">골목에 알맞은 자리</dt>
              <dd className="text-xl font-bold">{wanted === undefined ? '아직' : `${formatNumber(wanted)}자리`}</dd>
              <dd className="text-muted">지금 {formatNumber(whole.offered)}자리를 냈어요</dd>
            </>
          )}
        </dl>
      </div>

      <div className="min-w-0 p-5 lg:p-7">
        <ShareBar
          parts={[
            { key: 'home', label: game.home, value: home.taken, text: `${formatNumber(home.taken)}자리`, look: 'bg-home' },
            { key: 'away', label: game.away, value: away.taken, text: `${formatNumber(away.taken)}자리`, look: 'bg-away' },
            {
              key: 'open',
              label: '빈자리',
              value: both.offered - both.taken,
              text: `${formatNumber(both.offered - both.taken)}자리`,
              look: 'bg-[#dde1e6]',
            },
          ]}
        />
        <table className="mt-4 w-full text-right">
          <thead className="text-[0.8125rem] text-muted sm:text-sm [&_th]:pb-2 [&_th]:font-medium">
            <tr className="border-b border-ink">
              <th scope="col" className="text-left">
                구역
              </th>
              {heads.map((head, i) => (
                <th key={head} scope="col" className={`pl-2 ${i === 0 || i === heads.length - 1 ? 'max-sm:hidden' : ''}`}>
                  {head}
                </th>
              ))}
              <th scope="col">{total ? '찬 비율' : '예매율'}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map(({ key, name, cells, rate }) => (
              <tr
                key={key}
                onClick={() => onZone(key)}
                className={`h-13 cursor-pointer border-rule text-lg not-first:border-t hover:bg-chalk ${key === zone ? 'font-bold' : ''} ${zone !== 'all' && key !== zone ? 'text-muted' : ''}`}
              >
                <th scope="row" className="text-left text-base">
                  <button
                    type="button"
                    aria-pressed={key === zone}
                    className="flex min-h-11 items-center gap-2 font-[inherit]"
                  >
                    {key === 'all' ? (
                      <span aria-hidden="true" className="w-1 self-stretch" />
                    ) : (
                      <>
                        <span aria-hidden="true" className={`h-7 w-1 ${LOOKS[key]}`} />
                        <TeamLogo team={name} className="size-7 max-sm:hidden" />
                      </>
                    )}
                    {name}
                  </button>
                </th>
                {cells.map((cell, i) => (
                  <td key={heads[i]} className={`pl-2 ${i === 0 || i === cells.length - 1 ? 'max-sm:hidden' : ''}`}>
                    {formatNumber(cell)}
                  </td>
                ))}
                <td className="font-bold text-ink">{rate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

interface ShopTableProps {
  shops: ReservableShop[]
  /** 리포트가 나온 뒤의 숫자. 있으면 남은 좌석 대신 다녀간 손님과 음식값을 쓴다 */
  numbersOf?: Map<string, ReportNumbers>
  selectedId?: string
  onSelect: (id: string) => void
}

/** 가게를 줄 세운 표. 칸의 이름을 누르면 그 값으로 다시 세운다. */
function ShopTable({ shops, numbersOf, selectedId, onSelect }: ShopTableProps) {
  const sizes = seatsOf(shops).map(({ size }) => size)
  const heads = numbersOf ? ['찬 비율', '손님', '음식값'] : ['예매율', ...sizes.map((size) => `${size}인석`)]
  const widths = numbersOf ? ['', 'w-12 sm:w-16', 'w-21 sm:w-26'] : ['', 'w-11 sm:w-14', 'w-11 sm:w-14', 'w-11 sm:w-14']
  const [picked, setPicked] = useState<string>()
  const order = Math.max(heads.indexOf(picked ?? ''), 0)

  const rows = shops
    .map((shop) => {
      const numbers = numbersOf?.get(shop.id)
      const rate = numbers ? (numbers.occupancy ?? 0) : rateOf(shop)
      const cells = numbers
        ? [
            { value: numbers.seated, text: `${formatNumber(numbers.seated)}명` },
            { value: numbers.payment_amount, text: formatWon(numbers.payment_amount) },
          ]
        : seatsOf([shop]).map(({ count, reserved }) => ({ value: count - reserved, text: leftText(count, reserved) }))
      return { shop, rate, cells, values: [rate, ...cells.map(({ value }) => value)] }
    })
    .toSorted((a, b) => b.values[order] - a.values[order])

  return (
    <div>
      <table className="w-full table-fixed text-right text-[0.9375rem]">
        <thead>
          <tr className="border-b border-ink text-sm text-muted">
            <th scope="col" className="pb-1 text-left font-medium">
              가게
            </th>
            {heads.map((head, i) => (
              <th
                key={head}
                scope="col"
                aria-sort={i === order ? 'descending' : undefined}
                className={`pb-1 pl-2 ${i === 0 ? 'w-18 sm:w-44 sm:pl-4 sm:text-left' : widths[i]}`}
              >
                <button
                  type="button"
                  onClick={() => setPicked(head)}
                  className={`inline-flex min-h-8 items-center gap-0.5 whitespace-nowrap hover:text-ink ${i === order ? 'font-bold text-ink' : 'font-medium'}`}
                >
                  {head}
                  {i === order && <DownIcon className="size-3.5" />}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ shop, rate, cells }) => (
            <tr
              key={shop.id}
              onClick={() => onSelect(shop.id)}
              className={`tone-${shop.side} h-9 cursor-pointer border-rule not-first:border-t ${shop.id === selectedId ? 'bg-tone-soft font-semibold' : 'hover:bg-chalk'}`}
            >
              <th scope="row" className="text-left font-[inherit]">
                <button
                  type="button"
                  aria-pressed={shop.id === selectedId}
                  className="flex min-h-9 w-full min-w-0 items-center gap-2 pl-1"
                >
                  <SideDot side={shop.side} />
                  <span className="truncate">{shop.name}</span>
                </button>
              </th>
              <td className="pl-2 sm:pl-4">
                <span className="flex items-center justify-end gap-2.5">
                  <span className="grow max-sm:hidden">
                    <OccupancyBar value={rate} />
                  </span>
                  <strong className="w-10 shrink-0">{rate === 100 && !numbersOf ? '매진' : `${rate}%`}</strong>
                </span>
              </td>
              {cells.map(({ value, text }, i) => (
                <td key={heads[i + 1]} className={`pl-2 whitespace-nowrap ${value === 0 ? 'text-faint' : ''}`}>
                  {text}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!numbersOf && <p className="mt-3 text-right text-sm text-muted">좌석은 남은 개수예요</p>}
    </div>
  )
}

/** 내놓지 않은 종류는 줄표로, 다 나간 종류는 0으로 */
const leftText = (count: number, reserved: number) => (count === 0 ? '–' : `${count - reserved}`)

interface ShopCardProps {
  shop: ReservableShop
  game: GameRef
  /** 리포트가 나온 뒤의 숫자 */
  numbers?: ReportNumbers
}

/** 지도에서 고른 가게. 지도 아래쪽에 얹는다. */
function ShopCard({ shop, game, numbers }: ShopCardProps) {
  const { offered, reserved, rate } = fillOf([shop])
  const facts = numbers
    ? [
        ['예약', `${formatNumber(numbers.reserved)}명`],
        ['다녀간 손님', `${formatNumber(numbers.seated)}명`],
        ['음식값', formatWon(numbers.payment_amount)],
      ]
    : [
        ['예약', `${formatNumber(reserved)} / ${formatNumber(offered)}자리`],
        ['남은 좌석', openCount(shop) > 0 ? `${openCount(shop)}개` : '매진'],
        ['예매율', `${rate}%`],
      ]
  return (
    <div
      role="status"
      className={`tone-${shop.side} absolute inset-x-3 bottom-3 animate-rise rounded-lg border-t-4 border-tone bg-white p-4 shadow-[0_2px_16px_rgb(0_0_0/0.2)]`}
    >
      <div className="flex items-center gap-3">
        <TeamLogo team={game[shop.side]} className="size-9" />
        <p className="min-w-0 flex-1 leading-snug">
          <span className="block truncate text-lg font-bold">{shop.name}</span>
          <span className="block truncate text-sm text-muted">
            {shop.category}, {shop.address}
          </span>
        </p>
      </div>
      <dl className="mt-3 grid grid-cols-[auto_auto_auto] justify-between gap-x-4 border-t border-rule pt-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
