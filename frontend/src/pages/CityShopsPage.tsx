import { useState } from 'react'
import { useDemo, useReport, useReportGames, useShopBoard } from '../api/queries'
import type { GameReport, GameRef, ReservableShop, Side } from '../api/types'
import { GameTitle } from '../components/GameTitle'
import { DownIcon } from '../components/icons'
import { MailBox } from '../components/MailBox'
import { Pending } from '../components/Notice'
import { Segmented, SideDot } from '../components/Panel'
import { OccupancyBar } from '../components/Report'
import { formatNumber, formatWon } from '../lib/format'
import { fillOf, openCount, registeredShops } from '../lib/seats'

/** 가게별 기록. 경기가 끝나기 전에는 예매를, 다음 날부터는 다녀간 손님과 음식값을 표로 보인다. */
export function CityShopsPage() {
  const { data: demo } = useDemo()
  const board = useShopBoard(demo?.replay_game.id ?? '')
  const { data: reportGames } = useReportGames()
  const { data: report } = useReport(reportGames?.at(0)?.id)
  const [side, setSide] = useState<Side | 'all'>('all')
  if (!board.data) return <Pending {...board} />

  const { game, shops } = board.data
  const table = report ? visited(report) : booked(registeredShops(shops), game)
  return (
    <>
      <GameTitle title="가게별 기록" game={game} />
      <div className="mb-3">
        <Segmented
          legend="구역"
          name="shops-side"
          options={[
            { value: 'all', label: '골목 전체' },
            { value: 'home', label: game.home },
            { value: 'away', label: game.away },
          ]}
          value={side}
          onChange={setSide}
        />
      </div>
      <section className="panel p-5 lg:p-6">
        <ShopTable {...table} rows={table.rows.filter((row) => side === 'all' || row.side === side)} />
      </section>
      <section className="panel mt-3 p-5 lg:p-6">
        <MailBox shopId={null} description="경기 다음 날 가게별 손님과 음식값을 묶어 보내 드려요." />
      </section>
    </>
  )
}

interface Cell {
  text: string
  /** 줄 세울 때 쓰는 값 */
  value: number | string
}

interface TableProps {
  rateName: string
  /** 비율 뒤에 오는 칸의 이름 */
  heads: string[]
  rows: { id: string; name: string; side: Side; rate: number | null; cells: Cell[] }[]
}

function booked(shops: ReservableShop[], game: GameRef): TableProps {
  return {
    rateName: '예매율',
    heads: ['응원 구역', '내놓은 자리', '예약된 자리', '남은 좌석'],
    rows: shops.map((shop) => {
      const { offered, reserved, rate } = fillOf([shop])
      const open = openCount(shop)
      return {
        id: shop.id,
        name: shop.name,
        side: shop.side,
        rate,
        cells: [
          { text: game[shop.side], value: game[shop.side] },
          { text: `${formatNumber(offered)}자리`, value: offered },
          { text: `${formatNumber(reserved)}자리`, value: reserved },
          { text: open > 0 ? `${open}개` : '매진', value: open },
        ],
      }
    }),
  }
}

function visited({ shops }: GameReport): TableProps {
  return {
    rateName: '자리가 찬 비율',
    heads: ['내놓은 자리', '예약', '앉은 손님', '결제', '음식값'],
    rows: shops.map(({ shop, ...row }) => ({
      id: shop.id,
      name: shop.name,
      side: shop.side,
      rate: row.occupancy,
      cells: [
        { text: `${formatNumber(row.offered)}자리`, value: row.offered },
        { text: `${formatNumber(row.reserved)}명`, value: row.reserved },
        { text: `${formatNumber(row.seated)}명`, value: row.seated },
        { text: `${formatNumber(row.payment_count)}건`, value: row.payment_count },
        { text: formatWon(row.payment_amount), value: row.payment_amount },
      ],
    })),
  }
}

const NAME = '가게'

function ShopTable({ rateName, heads, rows }: TableProps) {
  // 처음에는 비율이 높은 가게부터. 같은 이름을 다시 누르면 거꾸로 세운다.
  const [order, setOrder] = useState({ head: rateName, isUp: false })
  const at = heads.indexOf(order.head)
  const valueOf = ({ name, rate, cells }: TableProps['rows'][number]) =>
    order.head === NAME ? name : at >= 0 ? cells[at].value : (rate ?? -1)
  const sorted = rows.toSorted((a, b) => {
    const [x, y] = [valueOf(a), valueOf(b)]
    const gap = typeof x === 'string' || typeof y === 'string' ? `${x}`.localeCompare(`${y}`, 'ko') : x - y
    return order.isUp ? gap : -gap
  })
  const head = (name: string, isLeft = false) => (
    <th
      key={name}
      scope="col"
      aria-sort={order.head === name ? (order.isUp ? 'ascending' : 'descending') : undefined}
      className={isLeft ? 'text-left' : ''}
    >
      <button
        type="button"
        onClick={() => setOrder({ head: name, isUp: order.head === name ? !order.isUp : name === NAME })}
        className={`inline-flex min-h-9 items-center gap-1 hover:text-ink ${order.head === name ? 'font-bold text-ink' : ''}`}
      >
        {name}
        <DownIcon
          className={`size-4 transition-transform ${order.head === name ? '' : 'opacity-0'} ${order.isUp ? 'rotate-180' : ''}`}
        />
      </button>
    </th>
  )
  return (
    <>
      {/* 폰: 가게마다 세 줄 */}
      <ul className="-my-3.5 md:hidden">
        {sorted.map(({ id, name, side, rate, cells }) => (
          <li key={id} className={`tone-${side} border-rule py-3.5 not-first:border-t`}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="flex min-w-0 items-center gap-2 font-semibold">
                <SideDot side={side} />
                <span className="truncate">{name}</span>
              </p>
              <p className="shrink-0 font-bold">{rate === null ? '내놓지 않음' : `${rate}%`}</p>
            </div>
            {rate !== null && (
              <div className="my-1.5">
                <OccupancyBar value={rate} />
              </div>
            )}
            <p className="text-sm text-muted">{cells.map(({ text }, i) => `${heads[i]} ${text}`).join(', ')}</p>
          </li>
        ))}
      </ul>

      {/* PC: 표 */}
      <div className="overflow-x-auto max-md:hidden">
        <table className="w-full text-right text-[0.9375rem] font-medium whitespace-nowrap [&_td]:px-3 [&_td]:py-3 [&_th]:px-3 [&_th]:py-3 [&_th]:font-medium [&_tr>:first-child]:pl-0 [&_tr>:last-child]:pr-0">
          <thead className="text-sm text-muted">
            <tr className="border-b border-ink">
              {head(NAME, true)}
              {head(rateName, true)}
              {heads.map((name) => head(name))}
            </tr>
          </thead>
          <tbody>
            {sorted.map(({ id, name, side, rate, cells }) => (
              <tr key={id} className={`tone-${side} border-rule not-first:border-t hover:bg-chalk`}>
                <th scope="row" className="text-left font-semibold!">
                  <span className="flex max-w-56 items-center gap-2">
                    <SideDot side={side} />
                    <span className="truncate">{name}</span>
                  </span>
                </th>
                <td>
                  {rate === null ? (
                    <span className="block text-left text-muted">내놓지 않음</span>
                  ) : (
                    <span className="flex items-center gap-3">
                      <span className="w-16 xl:w-32">
                        <OccupancyBar value={rate} />
                      </span>
                      <strong>{rate}%</strong>
                    </span>
                  )}
                </td>
                {cells.map(({ text }, i) => (
                  <td key={heads[i]}>{text}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
